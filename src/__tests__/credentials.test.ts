import { normalizeCredentials, planCredentialRuns } from '../credentials';
import type { TestCase } from '../types';

test('accepts a single credential object or an array', () => {
  expect(
    normalizeCredentials({
      email: 'one@example.com',
      password: 'Secret123!',
      name: 'One',
    })
  ).toHaveLength(1);

  expect(
    normalizeCredentials([
      { email: 'one@example.com', password: 'Secret123!', name: 'One' },
      { email: 'two@example.com', password: 'Secret123!', name: 'Two' },
    ])
  ).toHaveLength(2);
});

test('runs shared cases once, then session cases for each account', () => {
  const cases: TestCase[] = [
    {
      name: 'Login rejects empty email and password',
      steps: [{ action: 'launch' }],
    },
    {
      name: 'Login with email and password',
      session: true,
      steps: [
        { action: 'type', testID: 'login-email', text: '${MOBITRIX_EMAIL}' },
      ],
    },
    {
      name: 'Logout',
      session: true,
      steps: [{ action: 'tap', testID: 'profile-logout' }],
    },
    {
      name: 'Register a new account',
      steps: [
        { action: 'type', testID: 'register-email', text: 'new@example.com' },
        { action: 'waitFor', testID: 'home-screen' },
      ],
    },
  ];

  const planned = planCredentialRuns(cases, [
    { email: 'one@example.com', password: 'a', name: 'One' },
    { email: 'two@example.com', password: 'b', name: 'Two' },
  ]);

  expect(planned.map((item) => item.testCase.name)).toEqual([
    'Login rejects empty email and password',
    'Register a new account',
    'Login with email and password (one@example.com)',
    'Logout (one@example.com)',
    'Login with email and password (two@example.com)',
    'Logout (two@example.com)',
  ]);
  expect(planned[2]?.vars.MOBITRIX_EMAIL).toBe('one@example.com');
  expect(planned[4]?.vars.MOBITRIX_EMAIL).toBe('two@example.com');
});
