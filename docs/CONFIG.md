# Config

`npx mobitrix init --app .` writes `mobitrix.config.json` in the app folder.

Passwords go in `.env`, not in the config file.

## Example

```json
{
  "appDir": ".",
  "testsDir": "e2e",
  "outputDir": "mobitrix-report",
  "metroPort": 8081,
  "credentials": {
    "email": "${MOBITRIX_EMAIL}",
    "password": "${MOBITRIX_PASSWORD}",
    "name": "${MOBITRIX_NAME}"
  },
  "ids": {
    "loginEmail": "login-email",
    "loginPassword": "login-password",
    "loginSubmit": "login-submit",
    "homeScreen": "home-screen"
  },
  "ios": {
    "bundleId": "com.example.app",
    "scheme": "Example",
    "simulator": "iPhone 17 Pro"
  },
  "android": {
    "packageName": "com.example.app",
    "activity": ".MainActivity"
  },
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": { "path": "/test/otp?email=${MOBITRIX_EMAIL}" },
    "session": { "path": "/me" }
  }
}
```

## Keys

| Key | Purpose |
|---|---|
| `credentials` | One account or an array of accounts |
| `values` | Extra values such as `phone`, `search`, `bio`. A string or an array |
| `ids` | Role to `testID` map |
| `api.baseUrl` | API website |
| `api.otp.path` | Live OTP lookup path |
| `api.session.path` | Signed-in user check, such as `/me` |
| `screens` | Extra screens: `{ "id": "cart-screen", "open": "tab-cart" }` |
| `flows` | Extra named cases with steps |
| `permissions` | `true` by default; auto-accept common Allow prompts |
| `ios.bundleId` / `ios.scheme` | iOS app identity |
| `ios.developmentTeam` | Needed for some physical iPhone runs |
| `android.packageName` / `android.activity` | Android app identity |

## `.env`

```sh
MOBITRIX_EMAIL=demo@example.app
MOBITRIX_PASSWORD=your-password
MOBITRIX_NAME=Demo User
```

Do **not** put `MOBITRIX_OTP` in `.env`. Mobitrix fetches the current OTP from `api.otp`.

Optional:

```sh
MOBITRIX_API_BASE=https://api.example.app
MOBITRIX_OTP_PATH=/test/otp?email=${MOBITRIX_EMAIL}
MOBITRIX_SESSION_PATH=/me
```

## Multiple accounts

Set `credentials` to an array. Cases marked `"session": true` run once per account: login, test the app, logout, then the next account.

Any key in `values` can be a string or an array. Arrays repeat the matching cases. Use `${MOBITRIX_SEARCH}` or `${SEARCH}` in steps.
