# Convert Maestro YAML to Testrix JSON

Map Maestro commands as follows:

| Maestro | Testrix |
|---|---|
| `launchApp` | `{ "action": "launch" }` |
| `tapOn: { id: "x" }` | `{ "action": "tap", "testID": "x" }` |
| `inputText: "value"` | `{ "action": "type", "testID": "<last focused id>", "text": "value" }` |
| `assertVisible: { id: "x" }` | `{ "action": "expectVisible", "testID": "x" }` |
| `assertNotVisible: { id: "x" }` | `{ "action": "expectNotVisible", "testID": "x" }` |
| `scroll` | `{ "action": "scroll", "direction": "down" }` |
| `hideKeyboard` | `{ "action": "hideKeyboard" }` |
| `back` | `{ "action": "back" }` |

If Maestro taps by text, replace the text with the matching `testID` from the React Native source.

Example input:

```yaml
appId: testrix.example
---
- launchApp
- tapOn:
    id: login-email
- inputText: ${TESTRIX_EMAIL}
- tapOn:
    id: login-submit
```

Example output:

```json
{
  "name": "login",
  "steps": [
    { "action": "launch" },
    { "action": "tap", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${TESTRIX_EMAIL}" },
    { "action": "tap", "testID": "login-submit" }
  ]
}
```
