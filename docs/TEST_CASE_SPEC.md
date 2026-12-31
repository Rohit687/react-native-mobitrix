# Testrix test case specification

Share this file with any AI model when you want existing tests converted into the format `react-native-testrix` can run.

Testrix does **not** call an AI API. The model reads this spec and writes `*.testrix.json` files.

## File rules

- One test case per file
- File name: `NN-short-name.testrix.json` (example: `02-login-with-email.testrix.json`)
- Encoding: UTF-8 JSON
- Location: `<app>/e2e/`
- Selectors: React Native `testID` only
- Credentials: use `${TESTRIX_EMAIL}`, `${TESTRIX_PASSWORD}`, `${TESTRIX_NAME}`

## JSON shape

```json
{
  "name": "Login with email and password",
  "platforms": ["ios", "android"],
  "steps": [
    { "action": "launch" },
    { "action": "waitFor", "testID": "login-screen", "timeoutMs": 20000 },
    { "action": "tap", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${TESTRIX_EMAIL}" },
    { "action": "tap", "testID": "login-password" },
    { "action": "type", "testID": "login-password", "text": "${TESTRIX_PASSWORD}" },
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
5. After login, wait for a post-login `testID` such as `home-screen` or `tab-home`.
6. For lists, feeds, settings, and long forms, add `scroll` steps.
7. For bottom tabs, tap each `tab-*` id.
8. Do not invent actions outside the table above.
9. Output valid JSON only. No comments, no trailing commas.

## Prompt to give an AI model

```text
Convert the attached test files into Testrix JSON using docs/TEST_CASE_SPEC.md.
Read the React Native source and use existing testID values.
Write one *.testrix.json file per flow into e2e/.
If login uses email and password, type ${TESTRIX_EMAIL} and ${TESTRIX_PASSWORD}, then submit.
Cover launch, auth, navigation, tabs, forms, scrolling, and logout when those screens exist.
```

## App requirements

Interactive elements need a stable `testID`:

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
```

On Android, also set `accessibilityLabel` to the same value as `testID` so the custom runner can find the node.
