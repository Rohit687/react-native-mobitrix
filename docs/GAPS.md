# Gaps

If the app uses WebView, Picker, maps, camera, or another standard control Mobitrix does not fully handle, record it.

```sh
npx mobitrix gaps --app .
```

This writes:

- `mobitrix-report/gaps.md`
- `mobitrix-report/gaps.json`

`npx mobitrix run` also writes the same report.

## Share a gap

1. Ask a developer to review `mobitrix-report/gaps.md`
2. Remove tokens, private keys, and other secrets
3. Share the cleaned file at [GitHub issues](https://github.com/Rohit687/react-native-mobitrix/issues)

To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict the gap report.
