# react-native-mobitrix

[![npm](https://img.shields.io/npm/v/react-native-mobitrix.svg)](https://www.npmjs.com/package/react-native-mobitrix)
[![license](https://img.shields.io/npm/l/react-native-mobitrix.svg)](LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-blue)

Mobitrix tests a React Native app the way a person would: it opens the app, taps buttons, types into fields, and checks that the right screens appear.

You do **not** add this package to CocoaPods, Gradle, or the app’s native iOS/Android folders. You install it with npm or yarn, give the important buttons and fields a name, then run a few commands.

This README is written so a developer, QA tester, or non-technical teammate can follow it with a little help on the first run.

## What you need

- A Mac, if you want to test iPhone / iOS
- Node.js 22.11 or newer ([download Node](https://nodejs.org/))
- Your React Native app already created and able to run
- For iPhone testing: Xcode, plus either the iOS Simulator or a real iPhone
- For Android testing: Android Studio, plus either an emulator or a real Android phone
- A debug build of the app (the normal development build, not a store build)

Check Node:

```sh
node -v
```

## Add Mobitrix to a new project

Do these steps in the **root folder of your React Native app** (the folder that contains `package.json`).

### Step 1. Open the app folder

In Terminal:

```sh
cd path/to/your-app
```

Replace `path/to/your-app` with your real folder, for example `cd ~/Projects/MyShopApp`.

### Step 2. Install the package

```sh
npm install --save-dev react-native-mobitrix
```

Or, if the project uses Yarn:

```sh
yarn add -D react-native-mobitrix
```

That is the full install. Do not run `pod install` for Mobitrix. Do not copy files into `ios/` or `android/`.

### Step 3. Name the important controls

Mobitrix finds buttons and fields by a name called `testID`. Ask the developer to add a `testID` to:

1. Login email field
2. Login password field
3. Login button
4. OTP field and OTP button, if login sends a verification code
5. The first screen that appears after a successful login

Example:

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<TextInput testID="login-password" accessibilityLabel="login-password" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
<View testID="home-screen" />
```

On Android, set `accessibilityLabel` to the **same** value as `testID`.

Use short names with dashes, such as `login-email`. Keep the same name on iOS and Android.

### Step 4. Let Mobitrix set itself up

```sh
npx mobitrix init --app .
```

Mobitrix will ask simple questions in the terminal:

- login email
- login password
- API website address
- OTP lookup path, if the app has an OTP screen
- any missing `testID` names

Press Enter to accept a suggested value. If you have a second test account, you can add it when asked.

This creates `mobitrix.config.json` in the app folder.

Any AI tool can follow the same steps from these files:

- `node_modules/react-native-mobitrix/AGENTS.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/SKILL.md`

### Step 5. Create the tests

```sh
npx mobitrix generate --app .
```

Mobitrix writes test files into the `e2e/` folder. You do not need to write these files by hand for a first run.

### Step 6. Start a simulator, emulator, or phone

Pick one:

- **iPhone Simulator:** open Xcode once, or just let Mobitrix start a simulator
- **Android emulator:** start it from Android Studio
- **Real iPhone:** unlock the phone, tap Trust, turn on Developer Mode, connect the cable, and keep the phone on the same Wi-Fi as the Mac
- **Real Android phone:** turn on USB debugging, connect the cable, and allow the computer

### Step 7. Run the tests

Simulator / emulator:

```sh
npx mobitrix run --app . --ios --android --yes
```

Real phone:

```sh
npx mobitrix run --app . --ios --android --device --yes
```

Leave the terminal open. Mobitrix will build the app if needed, open it, and run the flows.

When it finishes, it prints how many tests passed and failed. A full report is also written to `mobitrix-report/`.

## Short copy-paste version

From the app folder:

```sh
npm install --save-dev react-native-mobitrix
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix jira --app .
npx mobitrix run --app . --ios --android --yes
```

For a connected phone, use the last command with `--device`.

## If something goes wrong

| What you see | What to do |
|---|---|
| `command not found: npx` | Install Node.js, then close and reopen Terminal |
| `No physical iPhone is available` | Unlock the phone, tap Trust, enable Developer Mode, reconnect the cable |
| Android device not found | Turn on USB debugging and accept the prompt on the phone |
| Login test fails | Check the email/password, and check that the login `testID`s match the app |
| Android cannot find a button | Add `accessibilityLabel` with the same value as `testID` |
| iPhone cannot load the app | Keep the iPhone and Mac on the same Wi-Fi |

You can also run:

```sh
npx mobitrix doctor
```

This prints whether a phone or simulator is connected.

## If the app uses a component Mobitrix does not support yet

Mobitrix checks the project for **standard** React Native components and handling, such as WebView, Picker, DatePicker, maps, camera, or payment sheets. Custom app components are ignored.

### 1. Create the report in the app

From the React Native app folder:

```sh
npx mobitrix gaps --app .
```

This writes:

- `mobitrix-report/gaps.md` — the gap record
- `mobitrix-report/gaps.json` — the same list for tools

`npx mobitrix review` and `npx mobitrix run` also write these files.

### 2. Give the file to a developer

A non-technical person should not send the report directly. Ask a developer or team member to open `gaps.md` and check:

- the component is a standard React Native control, such as WebView or Picker
- the screen file and the test action are clear
- the file has **no** token or private key

### 3. Share it with this package

The developer shares the cleaned `gaps.md` here:

- GitHub issues: [https://github.com/Rohit687/react-native-mobitrix/issues](https://github.com/Rohit687/react-native-mobitrix/issues)

Use a title like: `Gap: WebView handling missing`

Paste only:

- component name
- screen file
- what the E2E test should do
- the `gaps.md` content after secrets are removed

To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.

### 4. Develop the missing handling in this package

In `react-native-mobitrix`:

1. Open an issue first if the change adds a new action or API.
2. Add the handling in the runner, for example a new step such as WebView or Picker support.
3. Update generation, the test spec, and this README if users need to call the new action.
4. Run:

```sh
yarn lint
yarn typecheck
yarn test
```

5. Open a pull request against this repo.

After that lands and a new npm version is published, the app can use the new handling.

Privacy rule: to fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.

## Login, API, OTP, and navigation

If the app flow is:

1. Enter username and password
2. App calls the login API
3. Enter OTP
4. App calls the OTP API
5. Open the next screens

Mobitrix checks that whole journey as E2E:

- types the username and password
- waits for the OTP screen, which proves the login API finished and navigation happened
- asks your API for the **current** OTP
- types that live OTP
- waits for the home screen, which proves the OTP API finished and navigation happened
- continues into tabs and other screens
- can also call an API directly with a `request` step and fail if the status or body is wrong

Do **not** save a fixed OTP such as `123456`. Each login can send a new code, so Mobitrix reads the latest code from config.

Add these `testID`s when the app has OTP:

```tsx
<View testID="otp-screen" />
<TextInput testID="otp-input" accessibilityLabel="otp-input" />
<Pressable testID="otp-submit" accessibilityLabel="otp-submit" />
```

The easy way is to run `npx mobitrix init --app .` and answer the API questions.

You can also put this in `mobitrix.config.json`:

```json
{
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": {
      "path": "/test/otp?email=${MOBITRIX_EMAIL}",
      "save": { "MOBITRIX_OTP": "otp" }
    },
    "session": {
      "path": "/me"
    }
  }
}
```

Ask the backend developer for two things:

1. The API website address, such as `https://api.example.app`
2. The path that returns the current OTP for the test account, such as `/test/otp?email=...`

If that lookup is missing, Mobitrix asks in the terminal for the OTP that just arrived. It does not store that code for the next run.

A test can also call the API itself:

```json
{
  "action": "request",
  "method": "GET",
  "url": "${MOBITRIX_API_BASE}/test/otp?email=${MOBITRIX_EMAIL}",
  "status": 200,
  "save": { "MOBITRIX_OTP": "otp" }
}
```

## What Mobitrix does for you

- Reviews the app source
- Uses your `testID` values
- Asks for missing IDs or login details in the terminal
- Creates negative and positive login tests
- Follows OTP screens, API-backed submits, and navigation to the next screen
- Opens extra screens it finds, accepts permission popups, and can open deep links
- Converts Jira tickets into config and E2E cases
- Runs the flows on iOS and Android
- Can use a simulator, emulator, or a real phone

The runner is built in. It uses `adb` / UIAutomator on Android and a bundled XCUITest driver on iOS. No Detox, Maestro, or Appium install is required.

Mobitrix does not call an AI API. Share [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md) with any AI model to convert existing tests into the supported JSON style.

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
| `mobitrix gaps --app <dir>` | Record unsupported standard components in `gaps.md` for a developer to review |
| `mobitrix generate --app <dir>` | Create negative and positive Mobitrix cases |
| `mobitrix convert --app <dir>` | Convert Maestro, Detox, Appium, Cucumber, Jest files |
| `mobitrix jira --app <dir>` | Convert Jira tickets into Mobitrix config and JSON cases |
| `mobitrix run --app <dir> [--ios] [--android] [--device]` | Review, prepare tests, launch apps, run E2E |

Useful flags: `--email`, `--password`, `--yes`, `--device`, `--simulator`, `--udid`, `--serial`.

If a phone is connected, `mobitrix run` uses that physical device. Pass `--simulator` to keep using a simulator or emulator. Pass `--device` to fail when no phone is connected.

Physical iPhone runs need the phone unlocked, trusted, and on the same Wi-Fi as the Mac so the debug build can reach Metro. Android physical devices use `adb reverse` over USB.

## Jira tickets

If the project already has Jira tickets, Mobitrix can turn them into config and test cases.

The easy way:

1. In Jira, export the tickets as JSON or CSV
2. Put that file in a `jira/` folder inside the app
3. Run:

```sh
npx mobitrix jira --app .
```

Mobitrix reads the ticket title and description, writes `e2e/from-jira/*.mobitrix.json`, and updates `mobitrix.config.json` with any login IDs, phone numbers, or ticket keys it found.

You can also connect Jira directly. Put these in `.env`:

```sh
JIRA_BASE_URL=https://your-company.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_API_TOKEN=your-token
JIRA_PROJECT=APP
```

Then run the same `npx mobitrix jira --app .` command.

`npx mobitrix run --app .` also converts Jira tickets when it finds them.

## Config

`npx mobitrix init --app .` creates this file for you. You can also edit `mobitrix.config.json` in the app:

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
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": {
      "path": "/test/otp?email=${MOBITRIX_EMAIL}"
    },
    "session": {
      "path": "/me"
    }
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

## AI instruction files

These files are plain Markdown. Any AI tool can read them:

- [`AGENTS.md`](AGENTS.md) — main instructions
- [`skills/mobitrix-e2e/SKILL.md`](skills/mobitrix-e2e/SKILL.md) — setup and run steps
- [`skills/mobitrix-e2e/reference.md`](skills/mobitrix-e2e/reference.md) — config, actions, and case format
- [`docs/TEST_CASE_SPEC.md`](docs/TEST_CASE_SPEC.md) — test case conversion guide

In another app, give the AI:

```text
Read node_modules/react-native-mobitrix/AGENTS.md and follow it to add and run Mobitrix E2E tests.
```

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT
