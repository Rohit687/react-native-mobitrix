import Network
import UIKit
import XCTest

final class MobitrixDriverUITests: XCTestCase {
  func testServe() throws {
    continueAfterFailure = true
    let env = ProcessInfo.processInfo.environment
    let bundleId = env["MOBITRIX_BUNDLE_ID"] ?? "mobitrix.example"
    let port = UInt16(env["MOBITRIX_PORT"] ?? "22087") ?? 22087

    let app = XCUIApplication(bundleIdentifier: bundleId)
    app.launch()

    let server = DriverServer(app: app, bundleId: bundleId, port: port)
    try server.start()
    acceptLocalNetworkPrompt()

    let deadline = Date().addingTimeInterval(60 * 45)
    while Date() < deadline && !server.shouldStop {
      RunLoop.current.run(until: Date().addingTimeInterval(0.2))
    }
  }
}

final class DriverServer {
  private let app: XCUIApplication
  private let bundleId: String
  private let port: UInt16
  private var listener: NWListener?
  var shouldStop = false

  init(app: XCUIApplication, bundleId: String, port: UInt16) {
    self.app = app
    self.bundleId = bundleId
    self.port = port
  }

  func start() throws {
    let params = NWParameters.tcp
    listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
    listener?.newConnectionHandler = { [weak self] connection in
      connection.start(queue: .main)
      self?.receive(on: connection, buffer: Data())
    }
    listener?.start(queue: .main)
  }

  private func receive(on connection: NWConnection, buffer: Data) {
    connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
      guard let self else { return }
      var next = buffer
      if let data {
        next.append(data)
      }
      if let request = HTTPRequest.parse(next) {
        let response = self.handle(request)
        connection.send(content: response.serialize(), completion: .contentProcessed { _ in
          connection.cancel()
        })
        return
      }
      if isComplete || error != nil {
        connection.cancel()
        return
      }
      self.receive(on: connection, buffer: next)
    }
  }

  private func handle(_ request: HTTPRequest) -> HTTPResponse {
    guard request.path == "/command" else {
      return json(["ok": false, "error": "not found"], status: 404)
    }
    let payload = (try? JSONSerialization.jsonObject(with: request.body)) as? [String: Any] ?? [:]
    let action = payload["action"] as? String ?? ""
    do {
      let result = try perform(action: action, payload: payload)
      return json(result)
    } catch {
      return json(["ok": false, "error": error.localizedDescription], status: 500)
    }
  }

  private func perform(action: String, payload: [String: Any]) throws -> [String: Any] {
    let testID = payload["testID"] as? String
    let text = payload["text"] as? String
    let timeout = ((payload["timeoutMs"] as? Double) ?? 12000) / 1000
    let direction = payload["direction"] as? String ?? "down"

    switch action {
    case "ping":
      return ["ok": true]
    case "stop":
      shouldStop = true
      return ["ok": true]
    case "launch", "relaunch":
      app.terminate()
      app.launch()
      return ["ok": true]
    case "sleep":
      let ms = (payload["ms"] as? Double) ?? 500
      Thread.sleep(forTimeInterval: ms / 1000)
      return ["ok": true]
    case "waitFor", "expectVisible":
      let element = try require(testID, timeout: timeout)
      if !element.exists {
        throw DriverError.message("testID \(testID ?? "") was not found")
      }
      return ["ok": true]
    case "expectNotVisible":
      if let testID, find(testID).exists {
        throw DriverError.message("expected \(testID) to be hidden")
      }
      return ["ok": true]
    case "expectText":
      let element = try require(testID, timeout: timeout)
      let value = "\(element.label) \(element.value ?? "")"
      if let text, !value.contains(text) {
        throw DriverError.message("expected \(testID ?? "") to contain \(text)")
      }
      return ["ok": true]
    case "tap":
      let element = try require(testID, timeout: timeout)
      if element.isHittable {
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      } else {
        element.tap()
      }
      if testID?.hasPrefix("tab-") == true {
        Thread.sleep(forTimeInterval: 0.25)
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      }
      Thread.sleep(forTimeInterval: 0.35)
      return ["ok": true]
    case "type":
      let element = try require(testID, timeout: timeout)
      element.tap()
      enter(text ?? "", into: element)
      return ["ok": true]
    case "clear":
      let element = try require(testID, timeout: timeout)
      element.tap()
      if let current = element.value as? String {
        let deletes = String(repeating: XCUIKeyboardKey.delete.rawValue, count: max(current.count, 1))
        element.typeText(deletes)
      }
      return ["ok": true]
    case "scroll", "swipe":
      swipe(direction)
      Thread.sleep(forTimeInterval: 0.45)
      return ["ok": true]
    case "back":
      let back = app.navigationBars.buttons.firstMatch
      if back.exists {
        back.tap()
      } else {
        app.swipeRight()
      }
      return ["ok": true]
    case "hideKeyboard":
      dismissKeyboard()
      return ["ok": true]
    case "inspect":
      return inspectApp()
    case "screenshot":
      let shot = XCUIScreen.main.screenshot().pngRepresentation
      return ["ok": true, "png": shot.base64EncodedString()]
    case "openUrl":
      guard let text, let url = URL(string: text) else {
        throw DriverError.message("openUrl requires a valid url")
      }
      XCUIDevice.shared.system.open(url)
      Thread.sleep(forTimeInterval: 0.8)
      return ["ok": true]
    case "tapText":
      guard let text, !text.isEmpty else {
        throw DriverError.message("tapText requires text")
      }
      let match = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR identifier == %@", text, text)).firstMatch
      if !match.waitForExistence(timeout: timeout) {
        throw DriverError.message("iOS: text \"\(text)\" was not found")
      }
      match.tap()
      return ["ok": true]
    case "allowPermission":
      tapSystemButton(["Allow", "Allow While Using App", "Allow Once", "OK", "Continue"])
      return ["ok": true]
    case "dismissAlert":
      tapSystemButton(["OK", "Cancel", "Close", "Not Now", "Later", "Dismiss"])
      return ["ok": true]
    case "dismissBiometric":
      tapSystemButton(["Cancel", "Use Password", "Enter Password", "Use Passcode"])
      return ["ok": true]
    default:
      throw DriverError.message("unsupported action \(action)")
    }
  }

  private func inspectApp() -> [String: Any] {
    var nodes: [[String: Any]] = []
    var texts: [String] = []
    if let snapshot = try? app.snapshot() {
      collect(snapshot, nodes: &nodes, texts: &texts)
    }
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    if let snapshot = try? springboard.snapshot() {
      collectTexts(snapshot, texts: &texts)
    }
    return [
      "ok": true,
      "state": app.state.rawValue,
      "running": app.state == .runningForeground || app.state == .runningBackground,
      "nodes": nodes,
      "texts": texts,
    ]
  }

  private func collect(
    _ snapshot: XCUIElementSnapshot,
    nodes: inout [[String: Any]],
    texts: inout [String]
  ) {
    let identifier = snapshot.identifier
    let label = snapshot.label
    if !identifier.isEmpty || !label.isEmpty {
      nodes.append([
        "testID": identifier,
        "text": label,
        "x": snapshot.frame.origin.x,
        "y": snapshot.frame.origin.y,
        "width": snapshot.frame.size.width,
        "height": snapshot.frame.size.height,
      ])
    }
    if !label.isEmpty {
      texts.append(label)
    }
    if !identifier.isEmpty {
      texts.append(identifier)
    }
    for child in snapshot.children {
      collect(child, nodes: &nodes, texts: &texts)
    }
  }

  private func collectTexts(
    _ snapshot: XCUIElementSnapshot,
    texts: inout [String]
  ) {
    if !snapshot.label.isEmpty {
      texts.append(snapshot.label)
    }
    if !snapshot.identifier.isEmpty {
      texts.append(snapshot.identifier)
    }
    for child in snapshot.children {
      collectTexts(child, texts: &texts)
    }
  }

  private func tapSystemButton(_ labels: [String]) {
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    for label in labels {
      let system = springboard.buttons[label]
      if system.waitForExistence(timeout: 0.6) {
        system.tap()
        return
      }
      let local = app.buttons[label]
      if local.exists {
        local.tap()
        return
      }
    }
  }

  private func find(_ testID: String) -> XCUIElement {
    app.descendants(matching: .any).matching(identifier: testID).firstMatch
  }

  private func require(_ testID: String?, timeout: TimeInterval) throws -> XCUIElement {
    guard let testID, !testID.isEmpty else {
      throw DriverError.message("testID is required")
    }
    let element = find(testID)
    _ = element.waitForExistence(timeout: timeout)
    if !element.exists {
      throw DriverError.message("iOS: testID \"\(testID)\" was not found")
    }
    return element
  }

  private func dismissKeyboard() {
    let keyboard = app.keyboards.element
    guard keyboard.exists else { return }

    let hide = app.keyboards.buttons["Hide keyboard"]
    if hide.exists {
      hide.tap()
    } else {
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.22)).tap()
    }
    Thread.sleep(forTimeInterval: 0.4)
  }

  private func enter(_ text: String, into element: XCUIElement) {
    UIPasteboard.general.string = text
    element.press(forDuration: 1.1)
    let paste = app.menuItems["Paste"]
    if paste.waitForExistence(timeout: 2) {
      paste.tap()
      return
    }
    element.typeText(text)
  }

  private func swipe(_ direction: String) {
    switch direction {
    case "up":
      app.swipeDown()
    case "left":
      app.swipeRight()
    case "right":
      app.swipeLeft()
    default:
      app.swipeUp()
    }
  }

  private func json(_ object: [String: Any], status: Int = 200) -> HTTPResponse {
    let data = (try? JSONSerialization.data(withJSONObject: object)) ?? Data("{}".utf8)
    return HTTPResponse(status: status, body: data)
  }
}

private func acceptLocalNetworkPrompt() {
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let allow = springboard.buttons["Allow"]
  if allow.waitForExistence(timeout: 3) {
    allow.tap()
  }
}

enum DriverError: LocalizedError {
  case message(String)
  var errorDescription: String? {
    switch self {
    case .message(let text):
      return text
    }
  }
}

struct HTTPRequest {
  let path: String
  let body: Data

  static func parse(_ data: Data) -> HTTPRequest? {
    guard let raw = String(data: data, encoding: .utf8),
          let range = raw.range(of: "\r\n\r\n")
    else {
      return nil
    }
    let header = String(raw[..<range.lowerBound])
    let bodyStart = raw[range.upperBound...]
    let lines = header.split(separator: "\r\n")
    guard let requestLine = lines.first else { return nil }
    let parts = requestLine.split(separator: " ")
    let path = parts.count > 1 ? String(parts[1]) : "/"
    let lengthLine = lines.first { $0.lowercased().hasPrefix("content-length:") }
    let length = Int(lengthLine?.split(separator: ":").last?.trimmingCharacters(in: .whitespaces) ?? "0") ?? 0
    let bodyData = Data(bodyStart.utf8)
    if bodyData.count < length {
      return nil
    }
    return HTTPRequest(path: path, body: bodyData.prefix(length))
  }
}

struct HTTPResponse {
  let status: Int
  let body: Data

  func serialize() -> Data {
    var header = "HTTP/1.1 \(status) OK\r\n"
    header += "Content-Type: application/json\r\n"
    header += "Content-Length: \(body.count)\r\n"
    header += "Connection: close\r\n\r\n"
    var data = Data(header.utf8)
    data.append(body)
    return data
  }
}
