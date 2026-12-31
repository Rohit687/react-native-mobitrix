# react-native-testrix

[![npm](https://img.shields.io/npm/v/react-native-testrix.svg)](https://www.npmjs.com/package/react-native-testrix)
[![license](https://img.shields.io/npm/l/react-native-testrix.svg)](LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-blue)

End-to-end testing CLI for React Native apps on **iOS and Android**. Testrix reviews the app source, finds `testID` values, converts or generates test cases, boots a simulator/emulator, launches the app, and runs the flows.

The runner is built in. It uses `adb` / UIAutomator on Android and a bundled XCUITest driver on iOS. No Detox, Maestro, or Appium install is required.

Testrix does not call an AI API. Share [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md) with any AI model to convert existing tests into the supported JSON style.

## Requirements

- Node 22.11+
- Xcode and an iOS Simulator for iOS runs
- Android SDK, `adb`, and an emulator or device for Android runs
- A debug React Native app whose controls have `testID`

## Installation

```sh
npm install --save-dev react-native-testrix
# or
yarn add -D react-native-testrix
```

## Quick start

```sh
npx testrix doctor
npx testrix review --app .
npx testrix run --app . --ios --android
```

If `e2e/*.testrix.json` files exist, Testrix runs them. If only foreign tests exist, it converts them. If no tests exist, it reviews the code and generates cases.

## Test case style

One JSON file per flow:

```json
{
  "name": "Login with email and password",
  "steps": [
    { "action": "launch" },
    { "action": "waitFor", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${TESTRIX_EMAIL}" },
    { "action": "type", "testID": "login-password", "text": "${TESTRIX_PASSWORD}" },
    { "action": "hideKeyboard" },
    { "action": "tap", "testID": "login-submit" },
    { "action": "waitFor", "testID": "home-screen" }
  ]
}
```

Full spec: [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md)

Convert with any AI: [`docs/CONVERT_WITH_AI.md`](docs/CONVERT_WITH_AI.md)

## CLI

| Command | Purpose |
|---|---|
| `testrix doctor` | Print environment info |
| `testrix spec` | Print the path to the test case spec |
| `testrix review --app <dir>` | Scan source for screens, flows, and `testID`s |
| `testrix generate --app <dir>` | Create Testrix cases from the review |
| `testrix convert --app <dir>` | Convert Maestro, Detox, Appium, Cucumber, Jest files |
| `testrix run --app <dir> [--ios] [--android]` | Review, prepare tests, launch apps, run E2E |

## Config

Create `testrix.config.json` in the app:

```json
{
  "appDir": ".",
  "testsDir": "e2e",
  "credentials": {
    "email": "demo@testrix.app",
    "password": "Password123!"
  },
  "ios": { "bundleId": "com.example.app", "simulator": "iPhone 17 Pro" },
  "android": { "packageName": "com.example.app", "activity": ".MainActivity" }
}
```

Put secrets in `.env` as `TESTRIX_EMAIL` and `TESTRIX_PASSWORD`.

## Example app

The [`example/`](example/) app includes splash, onboarding, login, register, forgot password, bottom tabs, search, feed scrolling, item details, profile edit, settings, and logout. Every control has a `testID`.

```sh
yarn
yarn example ios
yarn example android
yarn testrix run --app example --ios --android
```

Demo login:

- Email: `demo@testrix.app`
- Password: `Password123!`

## Marking the app for E2E

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
```

On Android, set `accessibilityLabel` to the same value as `testID`.

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT
