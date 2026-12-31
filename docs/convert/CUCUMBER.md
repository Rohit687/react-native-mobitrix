# Convert Cucumber / Gherkin to Testrix JSON

Turn each Scenario into one `*.testrix.json` file.

| Gherkin | Testrix |
|---|---|
| Given I launch the app | `{ "action": "launch" }` |
| When I tap "login-submit" | `{ "action": "tap", "testID": "login-submit" }` |
| When I type "a@b.c" into "login-email" | `{ "action": "type", "testID": "login-email", "text": "a@b.c" }` |
| Then I see "home-screen" | `{ "action": "expectVisible", "testID": "home-screen" }` |
| When I scroll down | `{ "action": "scroll", "direction": "down" }` |

If a step uses a sentence instead of a `testID`, look up the control in the React Native source and use its `testID`.
