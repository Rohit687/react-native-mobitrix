# CLI

```sh
npx mobitrix <command> [flags]
```

## Commands

| Command | Use |
|---|---|
| `npx mobitrix doctor` | Check Node, simulators, emulators, and connected phones |
| `npx mobitrix spec` | Print the path to `docs/TEST_CASE_SPEC.md` |
| `npx mobitrix init --app .` | Ask for login, API, OTP path, and missing testIDs |
| `npx mobitrix review --app .` | Scan the app and write `mobitrix-report/review.md` |
| `npx mobitrix generate --app .` | Create `e2e/*.mobitrix.json` |
| `npx mobitrix convert --app .` | Convert existing tests into Mobitrix JSON |
| `npx mobitrix jira --app .` | Convert Jira tickets into config and cases |
| `npx mobitrix gaps --app .` | Record unsupported standard components |
| `npx mobitrix run --app . --ios --android --yes` | Run on simulator or emulator |
| `npx mobitrix run --app . --ios --android --device --yes` | Run on a connected phone |

## Flags

| Flag | Use |
|---|---|
| `--app <dir>` | App folder. Default is the current folder |
| `--ios` | Run iOS |
| `--android` | Run Android |
| `--yes` / `-y` | Keep suggested setup values |
| `--email` / `--password` / `--name` | Login values for this run |
| `--device` | Require a physical phone |
| `--simulator` | Keep the simulator or emulator |
| `--udid <id>` | Pick an iOS device or simulator |
| `--serial <id>` | Pick an Android device or emulator |
| `--skip-build` | Launch the installed app without rebuilding |
| `--jira-project <key>` | Jira project key |
| `--help` / `-h` | Show help |

If you omit `--ios` and `--android` on `run`, Mobitrix runs both.

If a phone is connected, `run` uses that physical device. Pass `--simulator` to keep a simulator or emulator. Pass `--device` to fail when no phone is connected.

## Help text

```sh
npx mobitrix --help
```
