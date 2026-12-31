import path from 'node:path';
import { serializeTestCase } from './parse';
import { reviewProject } from './review';
import { ensureDir, writeText } from './fsutil';
import type { ReviewReport, TestCase, TestStep, TestrixConfig } from './types';

export function generateTests(
  config: TestrixConfig,
  report: ReviewReport = reviewProject(config.appDir)
): TestCase[] {
  const ids = new Set(
    report.testIDs.length > 0
      ? report.testIDs
      : reviewProject(config.appDir).testIDs
  );
  const cases: TestCase[] = [];

  cases.push({
    name: 'Launch app',
    steps: [
      { action: 'launch' },
      ...(pick(ids, [
        'splash-screen',
        'onboarding-screen',
        'login-screen',
        'home-screen',
      ])
        ? [
            {
              action: 'waitFor' as const,
              testID: pick(ids, [
                'splash-screen',
                'onboarding-screen',
                'login-screen',
                'home-screen',
              ]),
              timeoutMs: 20000,
            },
          ]
        : []),
    ],
  });

  if (ids.has('onboarding-skip') || ids.has('onboarding-next')) {
    const steps: TestStep[] = [
      { action: 'launch' },
      {
        action: 'waitFor',
        testID: ids.has('onboarding-screen')
          ? 'onboarding-screen'
          : 'onboarding-next',
        timeoutMs: 20000,
      },
    ];
    if (ids.has('onboarding-next')) {
      steps.push({ action: 'tap', testID: 'onboarding-next' });
    }
    if (ids.has('onboarding-skip')) {
      steps.push({ action: 'tap', testID: 'onboarding-skip' });
    }
    if (ids.has('login-screen')) {
      steps.push({ action: 'expectVisible', testID: 'login-screen' });
    }
    cases.push({ name: 'Onboarding', steps });
  }

  if (report.hasLogin && ids.has('login-email') && ids.has('login-password')) {
    cases.push({
      name: 'Login rejects empty submit',
      steps: [
        ...openLogin(ids),
        {
          action: 'tap',
          testID: ids.has('login-submit') ? 'login-submit' : 'login-email',
        },
        ...(ids.has('login-error')
          ? [{ action: 'expectVisible' as const, testID: 'login-error' }]
          : [{ action: 'expectVisible' as const, testID: 'login-screen' }]),
      ],
    });

    cases.push({
      name: 'Login with email and password',
      steps: [
        ...openLogin(ids),
        { action: 'tap', testID: 'login-email' },
        { action: 'type', testID: 'login-email', text: '${TESTRIX_EMAIL}' },
        { action: 'tap', testID: 'login-password' },
        {
          action: 'type',
          testID: 'login-password',
          text: '${TESTRIX_PASSWORD}',
        },
        { action: 'hideKeyboard' },
        {
          action: 'tap',
          testID: ids.has('login-submit') ? 'login-submit' : 'login-password',
        },
        {
          action: 'waitFor',
          testID:
            pick(ids, ['home-screen', 'tab-home', 'profile-screen']) ??
            'home-screen',
          timeoutMs: 15000,
        },
      ],
    });
  }

  if (
    report.hasRegister &&
    ids.has('register-email') &&
    ids.has('register-password')
  ) {
    cases.push({
      name: 'Register a new account',
      steps: [
        ...openLogin(ids),
        ...(ids.has('login-go-register')
          ? [{ action: 'tap' as const, testID: 'login-go-register' }]
          : []),
        {
          action: 'waitFor',
          testID: ids.has('register-screen')
            ? 'register-screen'
            : 'register-email',
        },
        ...(ids.has('register-name')
          ? [
              { action: 'tap' as const, testID: 'register-name' },
              {
                action: 'type' as const,
                testID: 'register-name',
                text: '${TESTRIX_NAME}',
              },
            ]
          : []),
        { action: 'tap', testID: 'register-email' },
        {
          action: 'type',
          testID: 'register-email',
          text: 'new.user+testrix@example.com',
        },
        { action: 'tap', testID: 'register-password' },
        {
          action: 'type',
          testID: 'register-password',
          text: '${TESTRIX_PASSWORD}',
        },
        ...(ids.has('register-confirm')
          ? [
              { action: 'tap' as const, testID: 'register-confirm' },
              {
                action: 'type' as const,
                testID: 'register-confirm',
                text: '${TESTRIX_PASSWORD}',
              },
            ]
          : []),
        { action: 'hideKeyboard' },
        ...(ids.has('register-submit')
          ? [{ action: 'tap' as const, testID: 'register-submit' }]
          : []),
        {
          action: 'waitFor',
          testID:
            pick(ids, ['home-screen', 'login-screen', 'tab-home']) ??
            'home-screen',
          timeoutMs: 15000,
        },
      ],
    });
  }

  const tabs = [...ids].filter((id) => id.startsWith('tab-')).sort();
  if (tabs.length > 0) {
    cases.push({
      name: 'Bottom tabs and main screens',
      steps: [
        ...loginIfNeeded(ids, report),
        ...tabs.flatMap((tab) => [
          { action: 'tap' as const, testID: tab },
          { action: 'sleep' as const, ms: 400 },
        ]),
      ],
    });
  }

  if (report.hasScroll) {
    const scrollID = pick(ids, [
      'feed-list',
      'home-scroll',
      'settings-scroll',
      'search-list',
    ]);
    cases.push({
      name: 'Scroll lists and long screens',
      steps: [
        ...loginIfNeeded(ids, report),
        ...(ids.has('tab-feed')
          ? [{ action: 'tap' as const, testID: 'tab-feed' }]
          : []),
        ...(scrollID ? [{ action: 'waitFor' as const, testID: scrollID }] : []),
        { action: 'scroll', direction: 'down', testID: scrollID },
        { action: 'scroll', direction: 'down', testID: scrollID },
        { action: 'scroll', direction: 'up', testID: scrollID },
      ],
    });
  }

  if (ids.has('search-input')) {
    cases.push({
      name: 'Search form',
      steps: [
        ...loginIfNeeded(ids, report),
        ...(ids.has('tab-search')
          ? [{ action: 'tap' as const, testID: 'tab-search' }]
          : []),
        { action: 'waitFor', testID: 'search-input' },
        { action: 'tap', testID: 'search-input' },
        { action: 'type', testID: 'search-input', text: 'react' },
        { action: 'hideKeyboard' },
      ],
    });
  }

  if (ids.has('profile-edit') && ids.has('edit-save')) {
    cases.push({
      name: 'Edit profile form',
      steps: [
        ...loginIfNeeded(ids, report),
        ...(ids.has('tab-profile')
          ? [{ action: 'tap' as const, testID: 'tab-profile' }]
          : []),
        { action: 'tap', testID: 'profile-edit' },
        {
          action: 'waitFor',
          testID: ids.has('edit-profile-screen')
            ? 'edit-profile-screen'
            : 'edit-save',
        },
        ...(ids.has('edit-bio')
          ? [
              { action: 'tap' as const, testID: 'edit-bio' },
              { action: 'clear' as const, testID: 'edit-bio' },
              {
                action: 'type' as const,
                testID: 'edit-bio',
                text: 'Updated by Testrix',
              },
            ]
          : []),
        { action: 'hideKeyboard' },
        { action: 'tap', testID: 'edit-save' },
      ],
    });
  }

  if (ids.has('settings-notifications') || ids.has('settings-dark')) {
    cases.push({
      name: 'Settings toggles',
      steps: [
        ...loginIfNeeded(ids, report),
        ...(ids.has('tab-settings')
          ? [{ action: 'tap' as const, testID: 'tab-settings' }]
          : []),
        ...(ids.has('settings-notifications')
          ? [{ action: 'tap' as const, testID: 'settings-notifications' }]
          : []),
        ...(ids.has('settings-dark')
          ? [{ action: 'tap' as const, testID: 'settings-dark' }]
          : []),
        ...(ids.has('settings-scroll')
          ? [
              {
                action: 'scroll' as const,
                direction: 'down' as const,
                testID: 'settings-scroll',
              },
            ]
          : []),
      ],
    });
  }

  if (ids.has('profile-logout')) {
    cases.push({
      name: 'Logout',
      steps: [
        ...loginIfNeeded(ids, report),
        ...(ids.has('tab-profile')
          ? [{ action: 'tap' as const, testID: 'tab-profile' }]
          : []),
        { action: 'tap', testID: 'profile-logout' },
        ...(ids.has('login-screen')
          ? [{ action: 'waitFor' as const, testID: 'login-screen' }]
          : []),
      ],
    });
  }

  return cases;
}

export function writeGeneratedTests(
  config: TestrixConfig,
  cases: TestCase[]
): string[] {
  ensureDir(config.testsDir);
  return cases.map((testCase, index) => {
    const slug = testCase.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filePath = path.join(
      config.testsDir,
      `${String(index + 1).padStart(2, '0')}-${slug}.testrix.json`
    );
    writeText(filePath, serializeTestCase(testCase));
    return filePath;
  });
}

function pick(ids: Set<string>, candidates: string[]): string | undefined {
  return candidates.find((id) => ids.has(id));
}

function openLogin(ids: Set<string>): TestStep[] {
  const steps: TestStep[] = [{ action: 'launch' }];
  if (ids.has('onboarding-skip')) {
    steps.push({
      action: 'waitFor',
      testID: ids.has('onboarding-screen')
        ? 'onboarding-screen'
        : 'onboarding-skip',
      timeoutMs: 20000,
    });
    steps.push({ action: 'tap', testID: 'onboarding-skip' });
  }
  steps.push({
    action: 'waitFor',
    testID: ids.has('login-screen') ? 'login-screen' : 'login-email',
    timeoutMs: 20000,
  });
  return steps;
}

function loginIfNeeded(ids: Set<string>, report: ReviewReport): TestStep[] {
  if (!(
    report.hasLogin &&
    ids.has('login-email') &&
    ids.has('login-password')
  )) {
    return [{ action: 'launch' }];
  }
  return [
    ...openLogin(ids),
    { action: 'tap', testID: 'login-email' },
    { action: 'type', testID: 'login-email', text: '${TESTRIX_EMAIL}' },
    { action: 'tap', testID: 'login-password' },
    { action: 'type', testID: 'login-password', text: '${TESTRIX_PASSWORD}' },
    { action: 'hideKeyboard' },
    {
      action: 'tap',
      testID: ids.has('login-submit') ? 'login-submit' : 'login-password',
    },
    {
      action: 'waitFor',
      testID: pick(ids, ['home-screen', 'tab-home']) ?? 'home-screen',
      timeoutMs: 15000,
    },
  ];
}
