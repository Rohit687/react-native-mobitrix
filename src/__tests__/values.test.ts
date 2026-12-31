import { interpolate } from '../fsutil';
import { planValueRuns, zipValueRows, normalizeValues } from '../values';
import type { TestCase } from '../types';

test('normalizes any key to a list of values', () => {
  expect(
    normalizeValues({
      search: ['react', 'login'],
      bio: 'Updated by Mobitrix',
    })
  ).toEqual({
    SEARCH: ['react', 'login'],
    BIO: ['Updated by Mobitrix'],
  });
});

test('zips different keys by row', () => {
  expect(
    zipValueRows({
      EMAIL: ['one@example.com', 'two@example.com'],
      SEARCH: ['react', 'login'],
    })
  ).toEqual([
    { EMAIL: 'one@example.com', SEARCH: 'react' },
    { EMAIL: 'two@example.com', SEARCH: 'login' },
  ]);
});

test('repeats a case for every value row when a used key has many values', () => {
  const cases: TestCase[] = [
    {
      name: 'Launch app',
      steps: [{ action: 'launch' }],
    },
    {
      name: 'Search form',
      steps: [
        { action: 'type', testID: 'search-input', text: '${MOBITRIX_SEARCH}' },
      ],
    },
  ];

  const planned = planValueRuns(cases, {
    credentials: [
      { email: 'one@example.com', password: 'a', name: 'One' },
      { email: 'two@example.com', password: 'b', name: 'Two' },
    ],
    values: { search: ['react', 'login'] },
  });

  expect(planned.map((item) => item.testCase.name)).toEqual([
    'Launch app',
    'Search form (one@example.com)',
    'Search form (two@example.com)',
  ]);
  expect(planned[1]?.vars.MOBITRIX_SEARCH).toBe('react');
  expect(planned[2]?.vars.MOBITRIX_SEARCH).toBe('login');
});

test('runs shared cases first, then repeats session cases per row', () => {
  const planned = planValueRuns(
    [
      { name: 'Launch app', steps: [{ action: 'launch' }] },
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
    ],
    {
      credentials: [
        { email: 'one@example.com', password: 'a', name: 'One' },
        { email: 'two@example.com', password: 'b', name: 'Two' },
      ],
      values: {},
    }
  );

  expect(planned.map((item) => item.testCase.name)).toEqual([
    'Launch app',
    'Login with email and password (one@example.com)',
    'Logout (one@example.com)',
    'Login with email and password (two@example.com)',
    'Logout (two@example.com)',
  ]);
});

test('interpolates custom keys', () => {
  expect(
    interpolate('Find ${MOBITRIX_SEARCH} and ${PHONE}', {
      MOBITRIX_SEARCH: 'react',
      PHONE: '999',
    })
  ).toBe('Find react and 999');
});
