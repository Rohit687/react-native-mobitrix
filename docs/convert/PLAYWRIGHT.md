# Convert Playwright tests to Testrix JSON

Playwright is usually web-only. Convert the user journey, not the browser APIs.

| Playwright | Testrix |
|---|---|
| `page.goto` / open app | `{ "action": "launch" }` |
| `page.getByTestId("x").click()` | `{ "action": "tap", "testID": "x" }` |
| `page.getByTestId("x").fill("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `expect(page.getByTestId("x")).toBeVisible()` | `{ "action": "expectVisible", "testID": "x" }` |
| scroll | `{ "action": "scroll", "direction": "down" }` |

Replace CSS, role, and text selectors with React Native `testID` values from the mobile source.
