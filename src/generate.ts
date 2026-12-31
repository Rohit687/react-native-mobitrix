import path from 'node:path';
import { serializeTestCase } from './parse';
import { resolveIds } from './ids';
import { reviewProject } from './review';
import { ensureDir, writeText } from './fsutil';
import type {
  IdMap,
  ReviewReport,
  TestCase,
  TestStep,
  MobitrixConfig,
} from './types';

export function generateTests(
  config: MobitrixConfig,
  report: ReviewReport = reviewProject(config.appDir)
): TestCase[] {
  const ids = resolveIds(report, config.ids);
  const cases: TestCase[] = [];

  cases.push({
    name: 'Launch app',
    steps: [{ action: 'launch' }, ...waitForFirstScreen(ids)],
  });

  if (ids.onboardingSkip || ids.onboardingNext) {
    const steps: TestStep[] = [
      { action: 'launch' },
      ...passSplash(ids),
      {
        action: 'waitFor',
        testID:
          ids.onboardingScreen ??
          ids.onboardingNext ??
          ids.onboardingSkip ??
          '',
        timeoutMs: 20000,
      },
    ];
    if (ids.onboardingNext) {
      steps.push({ action: 'tap', testID: ids.onboardingNext });
    }
    if (ids.onboardingSkip) {
      steps.push({ action: 'tap', testID: ids.onboardingSkip });
    }
    if (ids.loginScreen) {
      steps.push({ action: 'expectVisible', testID: ids.loginScreen });
    }
    cases.push({ name: 'Onboarding', steps });
  }

  if (ids.loginEmail && ids.loginPassword && ids.loginSubmit) {
    cases.push(...loginNegativeCases(ids));
    cases.push({
      name: 'Login with email and password',
      session: true,
      steps: [
        ...openLogin(ids),
        ...fillLogin(ids, '${MOBITRIX_EMAIL}', '${MOBITRIX_PASSWORD}'),
        {
          action: 'waitFor',
          testID:
            ids.homeScreen ?? ids.tabHome ?? ids.profileScreen ?? 'home-screen',
          timeoutMs: 15000,
        },
      ],
    });
  }

  if (ids.registerEmail && ids.registerPassword) {
    cases.push(...registerNegativeCases(ids));
    cases.push({
      name: 'Register a new account',
      session: false,
      steps: [
        ...openRegister(ids),
        ...(ids.registerName
          ? [
              { action: 'tap' as const, testID: ids.registerName },
              {
                action: 'type' as const,
                testID: ids.registerName,
                text: '${MOBITRIX_NAME}',
              },
            ]
          : []),
        { action: 'tap', testID: ids.registerEmail },
        {
          action: 'type',
          testID: ids.registerEmail,
          text: 'new.user+mobitrix@example.com',
        },
        { action: 'tap', testID: ids.registerPassword },
        {
          action: 'type',
          testID: ids.registerPassword,
          text: '${MOBITRIX_PASSWORD}',
        },
        ...(ids.registerConfirm
          ? [
              { action: 'tap' as const, testID: ids.registerConfirm },
              {
                action: 'type' as const,
                testID: ids.registerConfirm,
                text: '${MOBITRIX_PASSWORD}',
              },
            ]
          : []),
        { action: 'hideKeyboard' },
        ...(ids.registerSubmit
          ? [{ action: 'tap' as const, testID: ids.registerSubmit }]
          : []),
        {
          action: 'waitFor',
          testID:
            ids.homeScreen ?? ids.loginScreen ?? ids.tabHome ?? 'home-screen',
          timeoutMs: 15000,
        },
      ],
    });
  }

  if (ids.forgotEmail && ids.forgotSubmit) {
    cases.push({
      name: 'Forgot password rejects empty email',
      steps: [
        ...openForgot(ids),
        { action: 'tap', testID: ids.forgotSubmit },
        {
          action: 'expectVisible',
          testID: ids.forgotScreen ?? ids.forgotEmail,
        },
      ],
    });
    cases.push({
      name: 'Forgot password with email',
      steps: [
        ...openForgot(ids),
        { action: 'tap', testID: ids.forgotEmail },
        {
          action: 'type',
          testID: ids.forgotEmail,
          text: '${MOBITRIX_EMAIL}',
        },
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.forgotSubmit },
        ...(ids.forgotSuccess
          ? [{ action: 'expectVisible' as const, testID: ids.forgotSuccess }]
          : [
              {
                action: 'expectVisible' as const,
                testID: ids.forgotScreen ?? ids.forgotEmail,
              },
            ]),
      ],
    });
  }

  const tabs = [
    ids.tabHome,
    ids.tabSearch,
    ids.tabFeed,
    ids.tabProfile,
    ids.tabSettings,
  ].filter((id): id is string => Boolean(id));
  if (tabs.length > 0) {
    cases.push({
      name: 'Bottom tabs and main screens',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...tabs.flatMap((tab) => [
          { action: 'tap' as const, testID: tab },
          { action: 'sleep' as const, ms: 400 },
        ]),
      ],
    });
  }

  const scrollID = ids.feedList ?? ids.homeScroll ?? ids.settingsScroll;
  if (report.hasScroll || scrollID) {
    cases.push({
      name: 'Scroll lists and long screens',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...(ids.tabFeed
          ? [{ action: 'tap' as const, testID: ids.tabFeed }]
          : []),
        ...(scrollID ? [{ action: 'waitFor' as const, testID: scrollID }] : []),
        { action: 'scroll', direction: 'down', testID: scrollID },
        { action: 'scroll', direction: 'down', testID: scrollID },
        { action: 'scroll', direction: 'up', testID: scrollID },
      ],
    });
  }

  if (ids.searchInput) {
    cases.push({
      name: 'Search form',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...(ids.tabSearch
          ? [{ action: 'tap' as const, testID: ids.tabSearch }]
          : []),
        { action: 'waitFor', testID: ids.searchInput },
        { action: 'tap', testID: ids.searchInput },
        { action: 'type', testID: ids.searchInput, text: '${MOBITRIX_SEARCH}' },
        { action: 'hideKeyboard' },
      ],
    });
  }

  if (ids.profileEdit && ids.editSave) {
    cases.push({
      name: 'Edit profile form',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...(ids.tabProfile
          ? [{ action: 'tap' as const, testID: ids.tabProfile }]
          : []),
        { action: 'tap', testID: ids.profileEdit },
        {
          action: 'waitFor',
          testID: ids.editProfileScreen ?? ids.editSave,
        },
        ...(ids.editBio
          ? [
              { action: 'tap' as const, testID: ids.editBio },
              { action: 'clear' as const, testID: ids.editBio },
              {
                action: 'type' as const,
                testID: ids.editBio,
                text: '${MOBITRIX_BIO}',
              },
            ]
          : []),
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.editSave },
      ],
    });
  }

  if (ids.settingsNotifications || ids.settingsDark) {
    cases.push({
      name: 'Settings toggles',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...(ids.tabSettings
          ? [{ action: 'tap' as const, testID: ids.tabSettings }]
          : []),
        ...(ids.settingsNotifications
          ? [{ action: 'tap' as const, testID: ids.settingsNotifications }]
          : []),
        ...(ids.settingsDark
          ? [{ action: 'tap' as const, testID: ids.settingsDark }]
          : []),
        ...(ids.settingsScroll
          ? [
              {
                action: 'scroll' as const,
                direction: 'down' as const,
                testID: ids.settingsScroll,
              },
            ]
          : []),
      ],
    });
  }

  if (ids.profileLogout) {
    cases.push({
      name: 'Logout',
      session: true,
      steps: [
        ...loginIfNeeded(ids),
        ...(ids.tabProfile
          ? [{ action: 'tap' as const, testID: ids.tabProfile }]
          : []),
        { action: 'tap', testID: ids.profileLogout },
        ...(ids.loginScreen
          ? [{ action: 'waitFor' as const, testID: ids.loginScreen }]
          : []),
      ],
    });
  }

  return cases.filter((testCase) =>
    testCase.steps.every((step) => step.testID !== '')
  );
}

export function writeGeneratedTests(
  config: MobitrixConfig,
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
      `${String(index + 1).padStart(2, '0')}-${slug}.mobitrix.json`
    );
    writeText(filePath, serializeTestCase(testCase));
    return filePath;
  });
}

function loginNegativeCases(ids: IdMap): TestCase[] {
  return [
    {
      name: 'Login rejects empty email and password',
      steps: [
        ...openLogin(ids),
        { action: 'tap', testID: ids.loginSubmit ?? '' },
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects missing password',
      steps: [
        ...openLogin(ids),
        { action: 'tap', testID: ids.loginEmail ?? '' },
        {
          action: 'type',
          testID: ids.loginEmail ?? '',
          text: '${MOBITRIX_EMAIL}',
        },
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.loginSubmit ?? '' },
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects missing email',
      steps: [
        ...openLogin(ids),
        { action: 'tap', testID: ids.loginPassword ?? '' },
        {
          action: 'type',
          testID: ids.loginPassword ?? '',
          text: '${MOBITRIX_PASSWORD}',
        },
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.loginSubmit ?? '' },
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects invalid email',
      steps: [
        ...openLogin(ids),
        ...fillLogin(ids, '${MOBITRIX_INVALID_EMAIL}', '${MOBITRIX_PASSWORD}'),
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects unknown email',
      steps: [
        ...openLogin(ids),
        ...fillLogin(ids, '${MOBITRIX_UNKNOWN_EMAIL}', '${MOBITRIX_PASSWORD}'),
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects wrong password',
      steps: [
        ...openLogin(ids),
        ...fillLogin(ids, '${MOBITRIX_EMAIL}', '${MOBITRIX_WRONG_PASSWORD}'),
        ...expectLoginFailed(ids),
      ],
    },
    {
      name: 'Login rejects whitespace credentials',
      steps: [
        ...openLogin(ids),
        ...fillLogin(ids, '   ', '   '),
        ...expectLoginFailed(ids),
      ],
    },
  ];
}

function registerNegativeCases(ids: IdMap): TestCase[] {
  const cases: TestCase[] = [];
  if (ids.registerSubmit) {
    cases.push({
      name: 'Register rejects empty fields',
      steps: [
        ...openRegister(ids),
        { action: 'tap', testID: ids.registerSubmit },
        ...expectRegisterFailed(ids),
      ],
    });
  }
  if (
    ids.registerConfirm &&
    ids.registerSubmit &&
    ids.registerEmail &&
    ids.registerPassword
  ) {
    cases.push({
      name: 'Register rejects password mismatch',
      steps: [
        ...openRegister(ids),
        ...(ids.registerName
          ? [
              {
                action: 'type' as const,
                testID: ids.registerName,
                text: '${MOBITRIX_NAME}',
              },
            ]
          : []),
        {
          action: 'type',
          testID: ids.registerEmail,
          text: 'mismatch.user+mobitrix@example.com',
        },
        {
          action: 'type',
          testID: ids.registerPassword,
          text: '${MOBITRIX_PASSWORD}',
        },
        {
          action: 'type',
          testID: ids.registerConfirm,
          text: '${MOBITRIX_WRONG_PASSWORD}',
        },
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.registerSubmit },
        ...expectRegisterFailed(ids),
      ],
    });
  }
  if (ids.registerSubmit && ids.registerEmail && ids.registerPassword) {
    cases.push({
      name: 'Register rejects an existing email',
      steps: [
        ...openRegister(ids),
        ...(ids.registerName
          ? [
              {
                action: 'type' as const,
                testID: ids.registerName,
                text: '${MOBITRIX_NAME}',
              },
            ]
          : []),
        {
          action: 'type',
          testID: ids.registerEmail,
          text: '${MOBITRIX_EMAIL}',
        },
        {
          action: 'type',
          testID: ids.registerPassword,
          text: '${MOBITRIX_PASSWORD}',
        },
        ...(ids.registerConfirm
          ? [
              {
                action: 'type' as const,
                testID: ids.registerConfirm,
                text: '${MOBITRIX_PASSWORD}',
              },
            ]
          : []),
        { action: 'hideKeyboard' },
        { action: 'tap', testID: ids.registerSubmit },
        ...expectRegisterFailed(ids),
      ],
    });
  }
  return cases;
}

function expectLoginFailed(ids: IdMap): TestStep[] {
  const steps: TestStep[] = [];
  if (ids.loginError) {
    steps.push({ action: 'expectVisible', testID: ids.loginError });
  } else {
    steps.push({
      action: 'expectVisible',
      testID: ids.loginScreen ?? ids.loginEmail ?? '',
    });
  }
  if (ids.homeScreen) {
    steps.push({ action: 'expectNotVisible', testID: ids.homeScreen });
  }
  return steps;
}

function expectRegisterFailed(ids: IdMap): TestStep[] {
  if (ids.registerError) {
    return [{ action: 'expectVisible', testID: ids.registerError }];
  }
  return [
    {
      action: 'expectVisible',
      testID: ids.registerScreen ?? ids.registerEmail ?? '',
    },
  ];
}

function fillLogin(ids: IdMap, email: string, password: string): TestStep[] {
  return [
    { action: 'tap', testID: ids.loginEmail ?? '' },
    { action: 'type', testID: ids.loginEmail ?? '', text: email },
    { action: 'tap', testID: ids.loginPassword ?? '' },
    { action: 'type', testID: ids.loginPassword ?? '', text: password },
    { action: 'hideKeyboard' },
    { action: 'tap', testID: ids.loginSubmit ?? '' },
  ];
}

function waitForFirstScreen(ids: IdMap): TestStep[] {
  const first =
    ids.splashScreen ??
    ids.onboardingScreen ??
    ids.loginScreen ??
    ids.homeScreen ??
    ids.loginEmail;
  return first ? [{ action: 'waitFor', testID: first, timeoutMs: 20000 }] : [];
}

function passSplash(ids: IdMap): TestStep[] {
  if (!ids.splashContinue) {
    return [];
  }
  return [
    {
      action: 'waitFor',
      testID: ids.splashContinue,
      timeoutMs: 20000,
    },
    { action: 'tap', testID: ids.splashContinue },
  ];
}

function openLogin(ids: IdMap): TestStep[] {
  const steps: TestStep[] = [{ action: 'launch' }, ...passSplash(ids)];
  if (ids.onboardingSkip) {
    steps.push({
      action: 'waitFor',
      testID: ids.onboardingScreen ?? ids.onboardingSkip,
      timeoutMs: 20000,
    });
    steps.push({ action: 'tap', testID: ids.onboardingSkip });
  }
  steps.push({
    action: 'waitFor',
    testID: ids.loginScreen ?? ids.loginEmail ?? '',
    timeoutMs: 20000,
  });
  return steps;
}

function openRegister(ids: IdMap): TestStep[] {
  return [
    ...openLogin(ids),
    ...(ids.loginGoRegister
      ? [{ action: 'tap' as const, testID: ids.loginGoRegister }]
      : []),
    {
      action: 'waitFor',
      testID: ids.registerScreen ?? ids.registerEmail ?? '',
    },
  ];
}

function openForgot(ids: IdMap): TestStep[] {
  return [
    ...openLogin(ids),
    ...(ids.loginForgot
      ? [{ action: 'tap' as const, testID: ids.loginForgot }]
      : []),
    {
      action: 'waitFor',
      testID: ids.forgotScreen ?? ids.forgotEmail ?? '',
    },
  ];
}

function loginIfNeeded(ids: IdMap): TestStep[] {
  if (!(ids.loginEmail && ids.loginPassword && ids.loginSubmit)) {
    return [{ action: 'launch' }, ...waitForFirstScreen(ids)];
  }
  return [
    ...openLogin(ids),
    ...fillLogin(ids, '${MOBITRIX_EMAIL}', '${MOBITRIX_PASSWORD}'),
    {
      action: 'waitFor',
      testID: ids.homeScreen ?? ids.tabHome ?? 'home-screen',
      timeoutMs: 15000,
    },
  ];
}
