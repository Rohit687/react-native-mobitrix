# Mobitrix instructions for any AI tool

Read this file before adding or running `react-native-mobitrix` in a React Native app.

This file is plain Markdown. Any AI coding tool can follow it. It is not tied to one editor.

Also read:

- `skills/mobitrix-e2e/SKILL.md`
- `skills/mobitrix-e2e/reference.md`
- `README.md`
- `docs/TEST_CASE_SPEC.md`

## Goal

Install Mobitrix with npm or yarn, mark the app with `testID`, generate E2E cases, and run them on iOS and Android.

## Hard rules

- Do not add CocoaPods, Gradle, or files under `ios/` or `android/` for Mobitrix.
- Find controls by `testID`. On Android, set `accessibilityLabel` to the same value.
- Do not store a fixed OTP such as `123456`. Fetch the current OTP from `api.otp` in config.
- To fill remaining gaps, do not share tokens or private keys with us.
- Further than that, we will not restrict the gap report.
- If a standard React Native component is not supported, write `mobitrix-report/gaps.md` and ask a developer to share that file.

## Add Mobitrix to an app

Run these commands in the app root:

```sh
npm install --save-dev react-native-mobitrix
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix run --app . --ios --android --yes
```

For a connected phone, add `--device` to the run command.

Give the AI these files from the installed package:

- `node_modules/react-native-mobitrix/AGENTS.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/SKILL.md`
- `node_modules/react-native-mobitrix/docs/TEST_CASE_SPEC.md`

## Mark the app

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<TextInput testID="login-password" accessibilityLabel="login-password" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
<View testID="otp-screen" />
<TextInput testID="otp-input" accessibilityLabel="otp-input" />
<Pressable testID="otp-submit" accessibilityLabel="otp-submit" />
<View testID="home-screen" />
```

Other screens should use names such as `cart-screen` and `tab-cart` or `open-cart`.

## Config

`npx mobitrix init --app .` writes `mobitrix.config.json`.

OTP and API checks come from config:

```json
{
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": { "path": "/test/otp?email=${MOBITRIX_EMAIL}" },
    "session": { "path": "/me" }
  }
}
```

Put login passwords in `.env` as `MOBITRIX_EMAIL` and `MOBITRIX_PASSWORD`. Do not put `MOBITRIX_OTP`.

## Commands

| Command | Use |
|---|---|
| `npx mobitrix doctor` | Check devices |
| `npx mobitrix init --app .` | Ask for login, API, OTP path, and missing testIDs |
| `npx mobitrix generate --app .` | Create `e2e/*.mobitrix.json` |
| `npx mobitrix jira --app .` | Convert Jira tickets into config and cases |
| `npx mobitrix gaps --app .` | Record unsupported standard components |
| `npx mobitrix run --app . --ios --android --yes` | Run on simulator or emulator |
| `npx mobitrix run --app . --ios --android --device --yes` | Run on a connected phone |

During a run, crashes, freezes, redboxes, blank screens, scroll flicker, and other glitches are recorded in `mobitrix-report/issues.md` with the case, step, and screen.

## Jira

1. Put a Jira JSON or CSV export in `jira/`, or set `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, and `JIRA_PROJECT` in `.env`.
2. Run `npx mobitrix jira --app .`.
3. Cases go to `e2e/from-jira/`.

Never share `JIRA_API_TOKEN`.

## Gaps

```sh
npx mobitrix gaps --app .
```

This writes `mobitrix-report/gaps.md`. Ask a developer to review it. Share at https://github.com/Rohit687/react-native-mobitrix/issues.

To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.
