import { parseTestCase } from '../parse';

test('parses a valid Mobitrix case', () => {
  const parsed = parseTestCase({
    name: 'Login',
    steps: [
      { action: 'launch' },
      { action: 'type', testID: 'login-email', text: '${MOBITRIX_EMAIL}' },
    ],
  });
  expect(parsed.steps).toHaveLength(2);
});

test('rejects a tap without testID', () => {
  expect(() =>
    parseTestCase({
      name: 'Bad',
      steps: [{ action: 'tap' }],
    })
  ).toThrow(/testID/);
});

test('parses an API request step', () => {
  const parsed = parseTestCase({
    name: 'Login API',
    steps: [
      {
        action: 'request',
        method: 'POST',
        url: '${MOBITRIX_API_BASE}/auth/login',
        status: 200,
        body: '{"email":"${MOBITRIX_EMAIL}"}',
        save: { MOBITRIX_OTP: 'otp' },
      },
    ],
  });
  expect(parsed.steps[0]?.url).toContain('/auth/login');
  expect(parsed.steps[0]?.save?.MOBITRIX_OTP).toBe('otp');
});

test('parses deep link and permission steps', () => {
  const parsed = parseTestCase({
    name: 'Open cart link',
    steps: [
      { action: 'allowPermission' },
      { action: 'openUrl', url: 'myapp://cart' },
      { action: 'tapText', text: 'Allow' },
    ],
  });
  expect(parsed.steps[1]?.url).toBe('myapp://cart');
});
