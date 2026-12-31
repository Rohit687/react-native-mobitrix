import { parseTestCase } from '../parse';

test('parses a valid Testrix case', () => {
  const parsed = parseTestCase({
    name: 'Login',
    steps: [
      { action: 'launch' },
      { action: 'type', testID: 'login-email', text: '${TESTRIX_EMAIL}' },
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
