# Convert Jest / Testing Library tests to Testrix JSON

Jest tests are component tests. Convert only the user flow, then run it as device E2E.

| Jest / Testing Library | Testrix |
|---|---|
| render app | `{ "action": "launch" }` |
| `fireEvent.press(getByTestId("x"))` | `{ "action": "tap", "testID": "x" }` |
| `fireEvent.changeText(getByTestId("x"), "v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `getByTestId("x")` | `{ "action": "expectVisible", "testID": "x" }` |
| `queryByTestId("x")` is null | `{ "action": "expectNotVisible", "testID": "x" }` |

Keep `testID` values unchanged. Add `waitFor` after navigation because device UI is slower than Jest.
