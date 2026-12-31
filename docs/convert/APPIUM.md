# Convert Appium tests to Testrix JSON

| Appium | Testrix |
|---|---|
| launch / activate app | `{ "action": "launch" }` |
| `$("~login-submit").click()` | `{ "action": "tap", "testID": "login-submit" }` |
| `$("~login-email").setValue("v")` | `{ "action": "type", "testID": "login-email", "text": "v" }` |
| `driver.$("~home-screen")` displayed | `{ "action": "expectVisible", "testID": "home-screen" }` |
| swipe / scroll | `{ "action": "scroll", "direction": "down" }` |
| back | `{ "action": "back" }` |

Use accessibility ids (`~testID`) as Testrix `testID` values. Replace XPath or text selectors with the matching `testID` from source.
