# react-native-mobitrix

[![npm](https://img.shields.io/npm/v/react-native-mobitrix.svg)](https://www.npmjs.com/package/react-native-mobitrix)
[![license](https://img.shields.io/npm/l/react-native-mobitrix.svg)](LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-blue)

End-to-end testing CLI for React Native apps on **iOS and Android**. Mobitrix reviews the app source, uses your `testID` values, asks for any missing IDs or login credentials in the terminal, generates negative and positive cases, and runs the flows on a simulator, emulator, or a connected physical phone.

The runner is built in. It uses `adb` / UIAutomator on Android and a bundled XCUITest driver on iOS. No Detox, Maestro, or Appium install is required.

Mobitrix does not call an AI API. Share [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md) with any AI model to convert existing tests into the supported JSON style. That single file is the full test case and conversion spec.

## Requirements

- Node 22.11+
- Xcode and an iOS Simulator, or a physical iPhone with Developer Mode enabled
- Android SDK, `adb`, and an emulator or a physical device with USB debugging
- A debug React Native app whose controls have `testID`

## Installation

```sh
npm install --save-dev react-native-mobitrix
# or
yarn add -D react-native-mobitrix
```

## Use in another project

1. Add `testID` to the login email field, password field, submit button, and the first screen after login.
2. On Android, set `accessibilityLabel` to the same value as `testID`.
3. Run setup. If you already put a `testID` in config, Mobitrix uses it. If a value is missing, Mobitrix asks in the terminal.
4. Enter the login email and password when asked. Add more accounts if you want each login checked in turn.
5. Add any other key with one value or many values, such as `search` or `bio`.

```sh
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix run --app . --ios --android
npx mobitrix run --app . --ios --android --device
```

A simple login app only needs these IDs:

```json
{
  "ids": {
    "loginEmail": "login-email",
    "loginPassword": "login-password",
    "loginSubmit": "login-submit",
    "homeScreen": "home-screen"
  }
}
```

Generated cases cover empty submit, missing email, missing password, invalid email, unknown email, wrong password, whitespace credentials, then a successful login. Register, forgot password, tabs, forms, scroll, and logout are added when those `testID`s exist.

If `credentials` is an array, Mobitrix logs in with the first account, runs the app checks, logs out, then repeats the same app checks for the next account.

Any key in `values` can be a string or an array. A test uses `${MOBITRIX_SEARCH}` or `${SEARCH}`. If that key has several values, Mobitrix repeats the matching case for each row.

## Quick start

```sh
npx mobitrix doctor
npx mobitrix init --app .
npx mobitrix review --app .
npx mobitrix run --app . --ios --android
npx mobitrix run --app . --ios --android --device
```

If `e2e/*.mobitrix.json` files exist, Mobitrix runs them. If only foreign tests exist, it converts them. If no tests exist, it reviews the code and generates cases.

Pass credentials without a prompt:

```sh
npx mobitrix run --app . --email demo@mobitrix.app --password 'Password123!' --yes
```

## Test case style

One JSON file per flow:

```json
{
  "name": "Login with email and password",
  "steps": [
    { "action": "launch" },
    { "action": "waitFor", "testID": "login-email" },
    { "action": "type", "testID": "login-email", "text": "${MOBITRIX_EMAIL}" },
    { "action": "type", "testID": "login-password", "text": "${MOBITRIX_PASSWORD}" },
    { "action": "hideKeyboard" },
    { "action": "tap", "testID": "login-submit" },
    { "action": "waitFor", "testID": "home-screen" }
  ]
}
```

Full spec and conversion guide: [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md)

## CLI

| Command | Purpose |
|---|---|
| `mobitrix doctor` | Print environment info and connected devices |
| `mobitrix spec` | Print the path to the test case spec |
| `mobitrix init --app <dir>` | Ask for one or more login accounts, missing `testID`s, then write config |
| `mobitrix review --app <dir>` | Scan source for screens, flows, and `testID`s |
| `mobitrix generate --app <dir>` | Create negative and positive Mobitrix cases |
| `mobitrix convert --app <dir>` | Convert Maestro, Detox, Appium, Cucumber, Jest files |
| `mobitrix run --app <dir> [--ios] [--android] [--device]` | Review, prepare tests, launch apps, run E2E |

Useful flags: `--email`, `--password`, `--yes`, `--device`, `--simulator`, `--udid`, `--serial`.

If a phone is connected, `mobitrix run` uses that physical device. Pass `--simulator` to keep using a simulator or emulator. Pass `--device` to fail when no phone is connected.

Physical iPhone runs need the phone unlocked, trusted, and on the same Wi-Fi as the Mac so the debug build can reach Metro. Android physical devices use `adb reverse` over USB.

## Config

Create `mobitrix.config.json` in the app:

```json
{
  "appDir": ".",
  "testsDir": "e2e",
  "credentials": [
    { "email": "user1@example.app", "name": "User One" },
    { "email": "user2@example.app", "name": "User Two" }
  ],
  "values": {
    "search": ["react", "login"],
    "bio": ["Updated by Mobitrix", "QA profile"],
    "phone": "9999999999"
  },
  "ids": {
    "loginEmail": "login-email",
    "loginPassword": "login-password",
    "loginSubmit": "login-submit",
    "loginError": "login-error",
    "homeScreen": "home-screen"
  },
  "ios": {
    "bundleId": "com.example.app",
    "simulator": "iPhone 17 Pro",
    "developmentTeam": "ABCDE12345"
  },
  "android": { "packageName": "com.example.app", "activity": ".MainActivity" }
}
```

Put the login passwords in `.env`:

```sh
MOBITRIX_EMAIL=user1@example.app
MOBITRIX_PASSWORD=Password123!
MOBITRIX_EMAIL_2=user2@example.app
MOBITRIX_PASSWORD_2=Password123!
```

A single credentials object still works. An array runs: login account 1, test the app, logout, login account 2, test the app.

`values` keys are paired by row. Row 1 uses the first email, search, and bio. Row 2 uses the second. A key with one value is reused on every row.

If a `testID` is already in `ids`, Mobitrix uses that value. If it is missing, Mobitrix looks in the source, then asks in the terminal.

## Example app

The [`example/`](example/) app includes splash, onboarding, login, register, forgot password, bottom tabs, search, feed scrolling, item details, profile edit, settings, and logout. Every control has a `testID`.

```sh
yarn
yarn example ios
yarn example android
yarn mobitrix run --app example --ios --android --yes
yarn mobitrix run --app example --ios --android --device --yes
```

Demo logins:

- Email: `demo@mobitrix.app` / Password: `Password123!`
- Email: `qa@mobitrix.app` / Password: `Password123!`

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
