# react-native-mobitrix

[![npm](https://img.shields.io/npm/v/react-native-mobitrix.svg)](https://www.npmjs.com/package/react-native-mobitrix)
[![license](https://img.shields.io/npm/l/react-native-mobitrix.svg)](LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-blue)
![keywords](https://img.shields.io/badge/keywords-20-blue)

Mobitrix opens your React Native app, taps buttons, types into fields, and checks that the right screens appear.

You do **not** add it to CocoaPods, Gradle, `ios/`, or `android/`. Install it, name a few controls, then run 4 commands.

## About

Mobitrix is an end-to-end testing CLI for React Native apps on **iOS and Android**. It uses `testID` values, generates cases, runs on a simulator, emulator, or a connected phone, and records crashes and glitches.

| | |
|---|---|
| npm | [react-native-mobitrix](https://www.npmjs.com/package/react-native-mobitrix) |
| GitHub | [Rohit687/react-native-mobitrix](https://github.com/Rohit687/react-native-mobitrix) |
| Docs | [docs/](docs/README.md) |
| Issues | [GitHub issues](https://github.com/Rohit687/react-native-mobitrix/issues) |
| License | MIT |

### Keywords (20)

`react-native` `ios` `android` `e2e` `end-to-end` `testing` `testid` `cli` `automation` `mobitrix` `mobile-testing` `ui-testing` `qa` `typescript` `jira` `otp` `physical-device` `detox` `maestro` `appium`

## Documentation

| Page | What it covers |
|---|---|
| [Getting started](docs/GETTING_STARTED.md) | Install, mark the app, init, generate, and run |
| [CLI](docs/CLI.md) | Commands and flags |
| [Config](docs/CONFIG.md) | `mobitrix.config.json` and `.env` |
| [Devices](docs/DEVICES.md) | Simulator, emulator, and physical phones |
| [OTP and API](docs/OTP.md) | Live OTP lookup and request steps |
| [Jira](docs/JIRA.md) | Convert tickets into cases |
| [Gaps](docs/GAPS.md) | Unsupported standard components |
| [AI setup](docs/AI.md) | Files for any AI coding tool |
| [Test case spec](docs/TEST_CASE_SPEC.md) | JSON case format |

## Start here

In the app folder (the folder with `package.json`):

```sh
npm install --save-dev react-native-mobitrix
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix run --app . --ios --android --yes
```

That is the full first run. Yarn users can replace the first line with `yarn add -D react-native-mobitrix`.

For a real phone, use this last command instead:

```sh
npx mobitrix run --app . --ios --android --device --yes
```

## What you need

- Node.js 22.11 or newer. Check with `node -v`
- Your React Native app already running in debug mode
- iPhone: a Mac, Xcode, and a simulator or phone
- Android: Android Studio, and an emulator or phone

## Do these 5 things

### 1. Install

```sh
cd path/to/your-app
npm install --save-dev react-native-mobitrix
```

### 2. Name the important controls

Ask the developer to add `testID`. On Android, use the same value for `accessibilityLabel`.

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<TextInput testID="login-password" accessibilityLabel="login-password" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
<View testID="home-screen" />
```

If login sends an OTP, also add:

```tsx
<View testID="otp-screen" />
<TextInput testID="otp-input" accessibilityLabel="otp-input" />
<Pressable testID="otp-submit" accessibilityLabel="otp-submit" />
```

Use short dash names, such as `cart-screen` and `tab-cart`.

### 3. Answer the setup questions

```sh
npx mobitrix init --app .
```

Mobitrix asks for the login email, password, API address, OTP path, and any missing `testID`. Press Enter to keep a suggested value.

This writes `mobitrix.config.json`. Passwords go in `.env`, not in the config file.

### 4. Create the tests

```sh
npx mobitrix generate --app .
```

The files go in `e2e/`. You do not need to write them by hand for a first run.

### 5. Run

Start a simulator or emulator, or plug in a phone, then run:

```sh
npx mobitrix run --app . --ios --android --yes
```

Leave the terminal open. When it finishes, open:

- `mobitrix-report/results.json` for pass or fail
- `mobitrix-report/issues.md` if the app crashed, froze, flickered, or showed an error

## If login uses OTP

Do **not** save a fixed OTP such as `123456`.

During `init`, enter:

1. The API website, such as `https://api.example.app`
2. The path that returns the **current** OTP, such as `/test/otp?email=${MOBITRIX_EMAIL}`

Mobitrix then types username and password, waits for the OTP screen, fetches the live code, types it, and waits for the next screen.

If the OTP path is missing, Mobitrix asks in the terminal for the code that just arrived. It does not store that code.

## If something goes wrong

| What you see | What to do |
|---|---|
| `command not found: npx` | Install Node.js, then close and reopen Terminal |
| Phone not found | Unlock it, tap Trust or allow USB debugging, reconnect |
| Login test fails | Check email, password, and login `testID`s |
| Android cannot find a button | Set `accessibilityLabel` to the same value as `testID` |
| iPhone cannot load the app | Keep the phone and Mac on the same Wi-Fi |
| Crash, freeze, flicker, or blank screen | Open `mobitrix-report/issues.md` |

To check devices:

```sh
npx mobitrix doctor
```

## After the run

`mobitrix-report/issues.md` records where a problem happened:

- test case
- step number
- screen
- screenshot

A crash, freeze, or redbox fails the run. Flicker and other glitches are still saved.

## Optional: Jira tickets

1. Export tickets as JSON or CSV into a `jira/` folder
2. Run:

```sh
npx mobitrix jira --app .
```

Cases go to `e2e/from-jira/`. Never share `JIRA_API_TOKEN`.

## Optional: unsupported components

If the app uses WebView, Picker, maps, camera, or another standard control Mobitrix does not fully handle:

```sh
npx mobitrix gaps --app .
```

This writes `mobitrix-report/gaps.md`. Ask a developer to review it, then share the cleaned file at [GitHub issues](https://github.com/Rohit687/react-native-mobitrix/issues).

To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.

## Optional: more commands

| Command | Use |
|---|---|
| `npx mobitrix doctor` | Check phone or simulator |
| `npx mobitrix init --app .` | Setup questions |
| `npx mobitrix generate --app .` | Create tests |
| `npx mobitrix run --app . --ios --android --yes` | Run tests |
| `npx mobitrix jira --app .` | Convert Jira tickets |
| `npx mobitrix gaps --app .` | Record missing handling |

`--device` runs on a connected phone. `--simulator` keeps the simulator or emulator.

## Optional: AI setup

Any AI tool can follow:

```text
Read node_modules/react-native-mobitrix/AGENTS.md and follow it to add and run Mobitrix E2E tests.
```

Also useful:

- [`AGENTS.md`](AGENTS.md)
- [`skills/mobitrix-e2e/SKILL.md`](skills/mobitrix-e2e/SKILL.md)
- [`docs/`](docs/README.md)
- [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md)

## Example app

```sh
yarn
yarn example ios
yarn mobitrix run --app example --ios --yes
```

Demo login: `demo@mobitrix.app` / `Password123!`

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT
