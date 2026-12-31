# Convert tests with any AI model

Testrix accepts one style: `*.testrix.json` as described in [TEST_CASE_SPEC.md](./TEST_CASE_SPEC.md).

Use this workflow with ChatGPT, Claude, Gemini, Grok, Cursor, or any other model:

1. Open `docs/TEST_CASE_SPEC.md`.
2. Open the conversion note for the source format:
   - [Maestro](./convert/MAESTRO.md)
   - [Detox](./convert/DETOX.md)
   - [Appium](./convert/APPIUM.md)
   - [Cucumber](./convert/CUCUMBER.md)
   - [Jest / Testing Library](./convert/JEST.md)
   - [Playwright](./convert/PLAYWRIGHT.md)
   - [Cypress](./convert/CYPRESS.md)
3. Give the model:
   - this spec
   - the conversion note
   - the original tests
   - the React Native screens that contain `testID`
4. Save the model output as `e2e/*.testrix.json`.
5. Run `npx testrix run --app .`

Testrix can also convert common Maestro, Detox, Appium, Cucumber, and Jest files with `npx testrix convert`. AI conversion is the path for any other format or for incomplete source tests.
