# Getting started

## Requirements

- Node.js 22.11 or newer (`node -v`)
- A React Native app that already runs in debug mode
- iPhone: a Mac, Xcode, and a simulator or phone
- Android: Android Studio, and an emulator or phone

## First run

In the app folder (the folder with `package.json`):

```sh
npm install --save-dev react-native-mobitrix
npx mobitrix init --app .
npx mobitrix generate --app .
npx mobitrix run --app . --ios --android --yes
```

Yarn users can replace the first line with `yarn add -D react-native-mobitrix`.

For a real phone:

```sh
npx mobitrix run --app . --ios --android --device --yes
```

## Mark the app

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

## After the run

- `mobitrix-report/results.json` — pass or fail
- `mobitrix-report/issues.md` — crash, freeze, flicker, or error, with case, step, screen, and screenshot

A crash, freeze, or redbox fails the run. Flicker and other glitches are still saved.

## Next

- [CLI commands](CLI.md)
- [Config](CONFIG.md)
- [Physical devices](DEVICES.md)
- [OTP and API](OTP.md)
