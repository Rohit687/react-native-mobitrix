# Mobitrix E2E skill

Any AI tool can follow this file. Use it when adding, generating, or running React Native E2E tests with `react-native-mobitrix`.

Start with `AGENTS.md` in the package root, then use this file and `reference.md`.

## Rules

- Install with npm or yarn only. Do not add CocoaPods, Gradle, or files under `ios/` or `android/`.
- Find controls by `testID`. On Android, set `accessibilityLabel` to the same value.
- Do not store a fixed OTP. Fetch the current OTP from `api.otp` in config.
- To fill remaining gaps, do not share tokens or private keys with us.
- Further than that, we will not restrict the gap report.
- If a standard React Native component is not supported, record it in `gaps.md` and ask a developer to share that file.

## Add to a project

From the app root:

```sh
npm install --save-dev react-native-mobitrix
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix run --app . --ios --android --yes
```

Point the AI tool at these files:

- `node_modules/react-native-mobitrix/AGENTS.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/SKILL.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/reference.md`
- `node_modules/react-native-mobitrix/docs/TEST_CASE_SPEC.md`

## Mark the app

Add `testID` to login, OTP, and the first screen after login:

```tsx
<TextInput testID="login-email" accessibilityLabel="login-email" />
<TextInput testID="login-password" accessibilityLabel="login-password" />
<Pressable testID="login-submit" accessibilityLabel="login-submit" />
<View testID="otp-screen" />
<TextInput testID="otp-input" accessibilityLabel="otp-input" />
<Pressable testID="otp-submit" accessibilityLabel="otp-submit" />
<View testID="home-screen" />
```

For other screens, use names such as `cart-screen` and `tab-cart` or `open-cart`.

## Config

`npx mobitrix init --app .` writes `mobitrix.config.json`. OTP and API checks come from config:

```json
{
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": { "path": "/test/otp?email=${MOBITRIX_EMAIL}" },
    "session": { "path": "/me" }
  }
}
```

Put login passwords in `.env` as `MOBITRIX_EMAIL` and `MOBITRIX_PASSWORD`. Do not put a static `MOBITRIX_OTP`.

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

If the app crashes, freezes, shows a redbox, goes blank, flickers while scrolling, or shows another glitch, read `mobitrix-report/issues.md`. Each item names the case, step, and screen.

## Jira

1. Export tickets as JSON or CSV into a `jira/` folder, or set `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, and `JIRA_PROJECT` in `.env`.
2. Run `npx mobitrix jira --app .`.
3. Cases are written to `e2e/from-jira/`. Config is updated with ticket keys and any found IDs.

Never share `JIRA_API_TOKEN`.

## Gaps

```sh
npx mobitrix gaps --app .
```

This writes `mobitrix-report/gaps.md`. Ask a developer to review it. Share at https://github.com/Rohit687/react-native-mobitrix/issues.

To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.

## More detail

- Config, actions, and case format: [reference.md](reference.md)
- Full package guide: `README.md`
- Test case spec: `docs/TEST_CASE_SPEC.md` or `npx mobitrix spec`
