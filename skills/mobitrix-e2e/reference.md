# Mobitrix reference

Any AI tool can follow this file. It describes config, case format, and actions for `react-native-mobitrix`.

## Required app setup

- Debug build that can talk to Metro
- `testID` on interactive controls
- Android `accessibilityLabel` equal to `testID`
- iOS needs a Mac and Xcode
- Physical iPhone: unlocked, trusted, Developer Mode, same Wi-Fi as the Mac
- Physical Android: USB debugging

## Config keys

| Key | Purpose |
|---|---|
| `credentials` | One account or an array of accounts |
| `values` | Extra values such as `phone`, `search`, `bio` |
| `ids` | Role to `testID` map |
| `api.baseUrl` | API website |
| `api.otp.path` | Live OTP lookup path |
| `api.session.path` | Signed-in user check, such as `/me` |
| `screens` | Extra screens: `{ "id": "cart-screen", "open": "tab-cart" }` |
| `flows` | Extra named cases with steps |
| `permissions` | `true` by default; auto-accept common Allow prompts |

## Login and OTP flow

1. Type email and password, or phone
2. Wait for `otp-screen` if OTP exists
3. Call `api.otp` and save the current code
4. Type `${MOBITRIX_OTP}`
5. Wait for `home-screen`
6. Optional `api.session` request

## Case file

Write one `e2e/*.mobitrix.json` file per flow:

```json
{
  "name": "Login with email, password, and OTP",
  "session": true,
  "steps": [
    { "action": "launch" },
    { "action": "type", "testID": "login-email", "text": "${MOBITRIX_EMAIL}" },
    { "action": "type", "testID": "login-password", "text": "${MOBITRIX_PASSWORD}" },
    { "action": "tap", "testID": "login-submit" },
    { "action": "waitFor", "testID": "otp-screen" },
    { "action": "request", "method": "GET", "url": "${MOBITRIX_API_BASE}/test/otp?email=${MOBITRIX_EMAIL}", "save": { "MOBITRIX_OTP": "otp" } },
    { "action": "type", "testID": "otp-input", "text": "${MOBITRIX_OTP}" },
    { "action": "tap", "testID": "otp-submit" },
    { "action": "waitFor", "testID": "home-screen" }
  ]
}
```

## Actions

`launch`, `relaunch`, `waitFor`, `tap`, `type`, `clear`, `scroll`, `swipe`, `back`, `hideKeyboard`, `expectVisible`, `expectNotVisible`, `expectText`, `sleep`, `screenshot`, `request`, `openUrl`, `tapText`, `allowPermission`, `dismissAlert`, `dismissBiometric`

## Runtime issues

`npx mobitrix run` records crashes, freezes, redboxes, blank screens, scroll flicker, and other glitches in `mobitrix-report/issues.md` and `issues.json`. Each record includes platform, case, step, `testID`, screen, and screenshot.

## Gap share path

1. `npx mobitrix gaps --app .`
2. Developer reviews `mobitrix-report/gaps.md`
3. Share at https://github.com/Rohit687/react-native-mobitrix/issues
4. To fill remaining gaps, do not share tokens or private keys with us
5. Further than that, we will not restrict
