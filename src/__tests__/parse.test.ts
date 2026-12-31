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
