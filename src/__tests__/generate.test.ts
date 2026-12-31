import path from 'node:path';
import { loadConfig } from '../config';
import { generateTests } from '../generate';
import { reviewProject } from '../review';

const exampleDir = path.resolve(__dirname, '../../example');

test('generates negative login cases before a successful login', () => {
  const config = loadConfig(exampleDir);
  const cases = generateTests(config, reviewProject(exampleDir));
  const names = cases.map((item) => item.name);
  const successIndex = names.indexOf('Login with email and password');

  expect(names).toEqual(
    expect.arrayContaining([
      'Login rejects empty email and password',
      'Login rejects missing password',
      'Login rejects missing email',
      'Login rejects invalid email',
      'Login rejects unknown email',
      'Login rejects wrong password',
      'Login rejects whitespace credentials',
    ])
  );
  expect(successIndex).toBeGreaterThan(
    names.indexOf('Login rejects wrong password')
  );
  expect(
    cases.find((item) => item.name === 'Login with email and password')?.session
  ).toBe(true);
  expect(cases.find((item) => item.name === 'Logout')?.session).toBe(true);
  expect(
    cases
      .find((item) => item.name === 'Search form')
      ?.steps.some((step) => step.text === '${MOBITRIX_SEARCH}')
  ).toBe(true);
});

test('generates OTP, API, and navigation checks when OTP ids exist', () => {
  const config = loadConfig(exampleDir);
  const cases = generateTests(
    {
      ...config,
      api: {
        baseUrl: 'https://api.example.app',
        otp: {
          path: '/test/otp?email=${MOBITRIX_EMAIL}',
          save: { MOBITRIX_OTP: 'otp' },
        },
        session: { path: '/me' },
      },
      ids: {
        ...config.ids,
        otpScreen: 'otp-screen',
        otpInput: 'otp-input',
        otpSubmit: 'otp-submit',
        otpError: 'otp-error',
      },
    },
    reviewProject(exampleDir)
  );
  const success = cases.find(
    (item) => item.name === 'Login with email, password, and OTP'
  );
  expect(success?.steps.some((step) => step.testID === 'otp-input')).toBe(true);
  expect(success?.steps.some((step) => step.testID === 'home-screen')).toBe(
    true
  );
  expect(
    success?.steps.some(
      (step) =>
        step.action === 'request' &&
        step.url?.includes('/test/otp?email=${MOBITRIX_EMAIL}') &&
        step.save?.MOBITRIX_OTP === 'otp'
    )
  ).toBe(true);
  expect(
    success?.steps.some(
      (step) => step.action === 'type' && step.text === '${MOBITRIX_OTP}'
    )
  ).toBe(true);
  expect(
    success?.steps.some(
      (step) => step.action === 'request' && step.url?.endsWith('/me')
    )
  ).toBe(true);
  expect(
    success?.steps.some(
      (step) => step.text === '123456' || step.text === '654321'
    )
  ).toBe(false);
  expect(cases.some((item) => item.name === 'OTP rejects a wrong code')).toBe(
    true
  );
});

test('uses configured testIDs in generated login steps', () => {
  const config = loadConfig(exampleDir);
  config.ids = {
    ...config.ids,
    loginEmail: 'email-field',
    loginPassword: 'password-field',
    loginSubmit: 'sign-in-button',
  };
  const cases = generateTests(config, reviewProject(exampleDir));
  const login = cases.find(
    (item) => item.name === 'Login with email and password'
  );
  expect(login?.steps).toEqual(
    expect.arrayContaining([
      { action: 'type', testID: 'email-field', text: '${MOBITRIX_EMAIL}' },
      {
        action: 'type',
        testID: 'password-field',
        text: '${MOBITRIX_PASSWORD}',
      },
      { action: 'tap', testID: 'sign-in-button' },
    ])
  );
});
