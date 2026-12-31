# AI setup

Any AI coding tool can add and run Mobitrix. Give it these files from the installed package:

- `node_modules/react-native-mobitrix/AGENTS.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/SKILL.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/reference.md`
- `node_modules/react-native-mobitrix/docs/TEST_CASE_SPEC.md`

Prompt:

```text
Read node_modules/react-native-mobitrix/AGENTS.md and follow it to add and run Mobitrix E2E tests.
```

## Convert existing tests

Share [TEST_CASE_SPEC.md](TEST_CASE_SPEC.md) with the model, plus the original tests and the React Native screens that contain `testID`. Ask it to write one `e2e/*.mobitrix.json` file per flow.

## Hard rules

- Do not add CocoaPods, Gradle, or files under `ios/` or `android/` for Mobitrix
- Find controls by `testID`. On Android, set `accessibilityLabel` to the same value
- Do not store a fixed OTP. Fetch the current OTP from `api.otp` in config
- Never share `JIRA_API_TOKEN`, passwords, or private keys
