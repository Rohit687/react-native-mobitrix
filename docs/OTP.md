# OTP and API checks

Do **not** save a fixed OTP such as `123456`. Fetch the current code from the API.

## Setup

During `init`, enter:

1. The API website, such as `https://api.example.app`
2. The path that returns the **current** OTP, such as `/test/otp?email=${MOBITRIX_EMAIL}`

That writes:

```json
{
  "api": {
    "baseUrl": "https://api.example.app",
    "otp": { "path": "/test/otp?email=${MOBITRIX_EMAIL}" },
    "session": { "path": "/me" }
  }
}
```

## What the run does

1. Type email and password
2. Wait for `otp-screen`
3. Call `api.otp` and save the current code as `${MOBITRIX_OTP}`
4. Type that live value
5. Wait for `home-screen`
6. Optionally call `api.session`, such as `/me`

If the OTP path is missing, Mobitrix asks in the terminal for the code that just arrived. It does not store that code.

## Request steps

Use `{ "action": "request" }` when a case must call an API and check status or body:

```json
{
  "action": "request",
  "method": "GET",
  "url": "${MOBITRIX_API_BASE}/me",
  "status": 200
}
```

To save a JSON field for a later step:

```json
{
  "action": "request",
  "method": "GET",
  "url": "${MOBITRIX_API_BASE}/test/otp?email=${MOBITRIX_EMAIL}",
  "status": 200,
  "save": { "MOBITRIX_OTP": "otp" }
}
```

See [TEST_CASE_SPEC.md](TEST_CASE_SPEC.md) for the full case format.
