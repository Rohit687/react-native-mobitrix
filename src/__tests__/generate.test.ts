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
