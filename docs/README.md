# Mobitrix documentation

Mobitrix is an end-to-end testing CLI for React Native apps on iOS and Android. It finds controls by `testID`, generates cases, and runs them on a simulator, emulator, or a connected phone.

Start with the [README](../README.md) for the first run. Use the pages below for the full details.

## Guides

| Page | What it covers |
|---|---|
| [Getting started](GETTING_STARTED.md) | Install, mark the app, init, generate, and run |
| [CLI](CLI.md) | Every `mobitrix` command and flag |
| [Config](CONFIG.md) | `mobitrix.config.json`, `.env`, credentials, and API checks |
| [Devices](DEVICES.md) | Simulator, emulator, and physical phone runs |
| [OTP and API](OTP.md) | Live OTP lookup and request steps |
| [Jira](JIRA.md) | Turn tickets into E2E cases |
| [Gaps](GAPS.md) | Record unsupported standard components |
| [AI setup](AI.md) | Files to give any AI coding tool |
| [Test case spec](TEST_CASE_SPEC.md) | JSON case format and conversion rules |

## About

Mobitrix opens the app, taps buttons, types into fields, and checks that the right screens appear. You do **not** add it to CocoaPods, Gradle, `ios/`, or `android/`.

During a run, crashes, freezes, redboxes, blank screens, scroll flicker, and other glitches are recorded in `mobitrix-report/issues.md` with the case, step, and screen.

- npm: https://www.npmjs.com/package/react-native-mobitrix
- GitHub: https://github.com/Rohit687/react-native-mobitrix
- Issues: https://github.com/Rohit687/react-native-mobitrix/issues
