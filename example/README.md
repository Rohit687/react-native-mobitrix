# Mobitrix example

Sample React Native app used to exercise `react-native-mobitrix`.

Flows:

- Splash and onboarding
- Login with email and password
- Register and forgot password
- Bottom tabs: Home, Search, Feed, Profile, Settings
- Scrollable lists, search, item details
- Edit profile form, settings switches, logout

Demo account:

- Email: `demo@mobitrix.app`
- Password: `Password123!`

```sh
yarn example ios
yarn example android
yarn mobitrix run --app example --ios --android
yarn mobitrix gaps --app example
```

Any AI tool can set up Mobitrix in another app by reading:

- `node_modules/react-native-mobitrix/AGENTS.md`
- `node_modules/react-native-mobitrix/skills/mobitrix-e2e/SKILL.md`

If `mobitrix-report/gaps.md` lists a missing standard component, ask a developer to review that file and share it on [GitHub issues](https://github.com/Rohit687/react-native-mobitrix/issues). To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.
