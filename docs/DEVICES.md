# Devices

Mobitrix can run on a simulator, an emulator, or a connected phone.

## Check what is connected

```sh
npx mobitrix doctor
```

## Simulator or emulator

```sh
npx mobitrix run --app . --ios --android --simulator --yes
```

Start the simulator or emulator first, or let Mobitrix boot one.

## Physical phone

```sh
npx mobitrix run --app . --ios --android --device --yes
```

### iPhone

- Unlock the phone
- Enable Developer Mode
- Trust this Mac
- Keep the phone and Mac on the same Wi-Fi so the debug app can reach Metro
- Connect with a cable

Some device runs need a development team:

```json
{
  "ios": {
    "bundleId": "com.example.app",
    "scheme": "Example",
    "developmentTeam": "ABCDE12345"
  }
}
```

You can also set `MOBITRIX_DEVELOPMENT_TEAM`.

Pick one phone with `--udid`.

### Android

- Enable USB debugging
- Unlock the phone
- Allow the debugging prompt
- Connect with a cable

Android uses `adb reverse` over USB. Pick one device with `--serial`.

## If a phone is already connected

`npx mobitrix run` uses that physical device. Pass `--simulator` to stay on a simulator or emulator.
