# Convert Detox tests to Testrix JSON

| Detox | Testrix |
|---|---|
| `device.launchApp()` | `{ "action": "launch" }` |
| `element(by.id("x")).tap()` | `{ "action": "tap", "testID": "x" }` |
| `element(by.id("x")).typeText("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `element(by.id("x")).replaceText("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `element(by.id("x")).clearText()` | `{ "action": "clear", "testID": "x" }` |
| `element(by.id("x")).scroll(...)` | `{ "action": "scroll", "testID": "x", "direction": "down" }` |
| `expect(element(by.id("x"))).toBeVisible()` | `{ "action": "expectVisible", "testID": "x" }` |
| `expect(element(by.id("x"))).not.toBeVisible()` | `{ "action": "expectNotVisible", "testID": "x" }` |

Drop Jest `describe` / `it` wrappers. Keep one Testrix file per `it(...)` flow. Use `by.id` values as `testID`.
