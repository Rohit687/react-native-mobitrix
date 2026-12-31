# Mobitrix test case specification

Share **this single file** with any AI model to convert existing tests into the format `react-native-mobitrix` can run.

Mobitrix does not call an AI API. The model reads this file and writes `*.mobitrix.json` files.

## How to use this file with any AI

1. Give the model this file.
2. Give the model the original tests, in any format.
3. Give the model the React Native screens that contain `testID`.
4. Ask it to write one `e2e/*.mobitrix.json` file per flow.
5. Run `npx mobitrix run --app .`

Prompt:

```text
Convert the attached test files into Mobitrix JSON using TEST_CASE_SPEC.md.
Read the React Native source and use existing testID values.
Write one *.mobitrix.json file per flow into e2e/.
If login uses email and password, type ${MOBITRIX_EMAIL} and ${MOBITRIX_PASSWORD}, then submit.
Write negative login cases first: empty fields, missing email, missing password, invalid email, unknown email, wrong password, and whitespace.
Then write the successful login.
Mark post-login cases with `"session": true` so Mobitrix can repeat them for every credentials array entry: login, test the app, logout, then the next account.
Any key in config.values can be a string or an array. Use ${MOBITRIX_SEARCH} or ${SEARCH} in steps.
Cover launch, auth, navigation, tabs, forms, scrolling, and logout when those screens exist.
If mobitrix.config.json already has an ids value, use that testID.
Output valid JSON only.
```

## File rules

- One test case per file
- File name: `NN-short-name.mobitrix.json` (example: `02-login-with-email.mobitrix.json`)
- Encoding: UTF-8 JSON
- Location: `<app>/e2e/`
- Selectors: React Native `testID` only
- Credentials: use `${MOBITRIX_EMAIL}`, `${MOBITRIX_PASSWORD}`, `${MOBITRIX_NAME}`
- Any other value: use `${MOBITRIX_SEARCH}`, `${SEARCH}`, `${MOBITRIX_BIO}`, or any key from config.values
- Session cases: set `"session": true` on flows that run after login

## JSON shape

```json
{
  "name": "Login with email and password",
  "platforms": ["ios", "android"],
  "session": true,
  "steps": [
    { "action": "launch" },
    { "action": "waitFor", "testID": "login-screen", "timeoutMs": 20000 },
    { "action": "tap", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${MOBITRIX_EMAIL}" },
    { "action": "tap", "testID": "login-password" },
    { "action": "type", "testID": "login-password", "text": "${MOBITRIX_PASSWORD}" },
    { "action": "hideKeyboard" },
    { "action": "tap", "testID": "login-submit" },
    { "action": "waitFor", "testID": "home-screen", "timeoutMs": 15000 }
  ]
}
```

`platforms` is optional. When omitted, the case runs on iOS and Android.

## Allowed actions

| action | required fields | meaning |
|---|---|---|
| `launch` | | Start the app |
| `relaunch` | | Stop and start the app |
| `waitFor` | `testID` | Wait until the element exists |
| `tap` | `testID` | Tap the element |
| `type` | `testID`, `text` | Focus the field and type |
| `clear` | `testID` | Clear a text field |
| `scroll` | optional `testID`, `direction` | Scroll `up`, `down`, `left`, or `right` |
| `swipe` | optional `direction` | Same as scroll |
| `back` | | Navigate back |
| `hideKeyboard` | | Dismiss the keyboard |
| `expectVisible` | `testID` | Fail if the element is missing |
| `expectNotVisible` | `testID` | Fail if the element is present |
| `expectText` | `testID`, `text` | Fail if the element text does not contain `text` |
| `sleep` | `ms` | Pause |
| `screenshot` | optional `name` | Capture a screenshot |

## Conversion rules for any source format

1. Keep the original flow order.
2. Replace every selector with the app `testID`.
3. If a step uses visible text only, map it to the matching `testID` from the source code.
4. Login with email and password must type both fields, hide the keyboard, then submit.
5. Add negative login cases before the successful login.
6. After login, wait for a post-login `testID` such as `home-screen` or `tab-home`.
7. For lists, feeds, settings, and long forms, add `scroll` steps.
8. For bottom tabs, tap each `tab-*` id.
9. Add `waitFor` after navigation because device UI is slower than unit tests.
10. Drop wrappers such as `describe`, `it`, browser setup, cookies, and viewport commands.
11. Do not invent actions outside the allowed actions table.
12. Output valid JSON only. No comments, no trailing commas.

## Maestro YAML

| Maestro | Mobitrix |
|---|---|
| `launchApp` | `{ "action": "launch" }` |
| `tapOn: { id: "x" }` | `{ "action": "tap", "testID": "x" }` |
| `inputText: "value"` | `{ "action": "type", "testID": "<last focused id>", "text": "value" }` |
| `assertVisible: { id: "x" }` | `{ "action": "expectVisible", "testID": "x" }` |
| `assertNotVisible: { id: "x" }` | `{ "action": "expectNotVisible", "testID": "x" }` |
| `scroll` | `{ "action": "scroll", "direction": "down" }` |
| `hideKeyboard` | `{ "action": "hideKeyboard" }` |
| `back` | `{ "action": "back" }` |

If Maestro taps by text, replace the text with the matching `testID` from source.

## Detox

| Detox | Mobitrix |
|---|---|
| `device.launchApp()` | `{ "action": "launch" }` |
| `element(by.id("x")).tap()` | `{ "action": "tap", "testID": "x" }` |
| `element(by.id("x")).typeText("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `element(by.id("x")).replaceText("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `element(by.id("x")).clearText()` | `{ "action": "clear", "testID": "x" }` |
| `element(by.id("x")).scroll(...)` | `{ "action": "scroll", "testID": "x", "direction": "down" }` |
| `expect(element(by.id("x"))).toBeVisible()` | `{ "action": "expectVisible", "testID": "x" }` |
| `expect(element(by.id("x"))).not.toBeVisible()` | `{ "action": "expectNotVisible", "testID": "x" }` |

Keep one Mobitrix file per `it(...)` flow. Use `by.id` values as `testID`.

## Appium

| Appium | Mobitrix |
|---|---|
| launch / activate app | `{ "action": "launch" }` |
| `$("~login-submit").click()` | `{ "action": "tap", "testID": "login-submit" }` |
| `$("~login-email").setValue("v")` | `{ "action": "type", "testID": "login-email", "text": "v" }` |
| `driver.$("~home-screen")` displayed | `{ "action": "expectVisible", "testID": "home-screen" }` |
| swipe / scroll | `{ "action": "scroll", "direction": "down" }` |
| back | `{ "action": "back" }` |

Use accessibility ids (`~testID`) as Mobitrix `testID` values. Replace XPath or text selectors with the matching `testID` from source.

## Cucumber / Gherkin

Turn each Scenario into one `*.mobitrix.json` file.

| Gherkin | Mobitrix |
|---|---|
| Given I launch the app | `{ "action": "launch" }` |
| When I tap "login-submit" | `{ "action": "tap", "testID": "login-submit" }` |
| When I type "a@b.c" into "login-email" | `{ "action": "type", "testID": "login-email", "text": "a@b.c" }` |
| Then I see "home-screen" | `{ "action": "expectVisible", "testID": "home-screen" }` |
| When I scroll down | `{ "action": "scroll", "direction": "down" }` |

If a step uses a sentence instead of a `testID`, look up the control in the React Native source.

## Jest / Testing Library

Convert only the user flow, then run it as device E2E.

| Jest / Testing Library | Mobitrix |
|---|---|
| render app | `{ "action": "launch" }` |
| `fireEvent.press(getByTestId("x"))` | `{ "action": "tap", "testID": "x" }` |
| `fireEvent.changeText(getByTestId("x"), "v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `getByTestId("x")` | `{ "action": "expectVisible", "testID": "x" }` |
| `queryByTestId("x")` is null | `{ "action": "expectNotVisible", "testID": "x" }` |

Keep `testID` values unchanged.

## Playwright

Convert the user journey, not the browser APIs.

| Playwright | Mobitrix |
|---|---|
| `page.goto` / open app | `{ "action": "launch" }` |
| `page.getByTestId("x").click()` | `{ "action": "tap", "testID": "x" }` |
| `page.getByTestId("x").fill("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `expect(page.getByTestId("x")).toBeVisible()` | `{ "action": "expectVisible", "testID": "x" }` |
| scroll | `{ "action": "scroll", "direction": "down" }` |

Replace CSS, role, and text selectors with React Native `testID` values from the mobile source.

## Cypress

| Cypress | Mobitrix |
|---|---|
| `cy.visit` / open app | `{ "action": "launch" }` |
| `cy.get("[data-testid=x]").click()` | `{ "action": "tap", "testID": "x" }` |
| `cy.get("[data-testid=x]").type("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `cy.get("[data-testid=x]").should("be.visible")` | `{ "action": "expectVisible", "testID": "x" }` |
| `cy.scrollTo` | `{ "action": "scroll", "direction": "down" }` |

Use the mobile `testID` when it differs from web `data-testid`. Drop cookies, localStorage, and viewport commands.

## Any other format

If the source is not listed above:

1. Read the flow as a user journey.
2. Map open/start to `launch`.
3. Map click/press/tap to `tap`.
4. Map fill/type/input to `type`.
5. Map visible checks to `expectVisible` or `waitFor`.
6. Map scroll/swipe to `scroll`.
7. Use `testID` from the React Native source for every selector.

## Example conversion

Input:

```yaml
- launchApp
- tapOn:
    id: login-email
- inputText: ${MOBITRIX_EMAIL}
- tapOn:
    id: login-submit
```

Output:

```json
{
  "name": "login",
  "steps": [
    { "action": "launch" },
    { "action": "tap", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${MOBITRIX_EMAIL}" },
    { "action": "tap", "testID": "login-submit" }
  ]
}
```

## App requirements

Interactive elements need a stable `testID`:

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
```

On Android, also set `accessibilityLabel` to the same value as `testID` so the runner can find the node.
