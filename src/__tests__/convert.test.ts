import { convertByFormat } from '../convert';
import { detectFormat } from '../convert/detect';

const maestro = `
- launchApp
- tapOn:
    id: login-email
- inputText: demo@mobitrix.app
- tapOn:
    id: login-submit
`;

const detox = `
await device.launchApp();
await element(by.id('login-email')).typeText('demo@mobitrix.app');
await element(by.id('login-submit')).tap();
`;

test('detects Maestro and Detox', () => {
  expect(detectFormat('login.yaml', maestro)).toBe('maestro');
  expect(detectFormat('login.detox.js', detox)).toBe('detox');
});

test('converts Maestro YAML into Mobitrix steps', () => {
  const converted = convertByFormat('maestro', maestro, 'login.yaml');
  expect(converted.steps[0]?.action).toBe('launch');
  expect(converted.steps.some((step) => step.testID === 'login-submit')).toBe(
    true
  );
});

test('converts Detox into Mobitrix steps', () => {
  const converted = convertByFormat('detox', detox, 'login.detox.js');
  expect(converted.steps.some((step) => step.action === 'type')).toBe(true);
});
