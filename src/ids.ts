import type { IdMap, IdRole, ReviewReport } from './types';

export type IdRoleSpec = {
  role: IdRole;
  label: string;
  aliases: string[];
  group: 'launch' | 'login' | 'otp' | 'register' | 'forgot' | 'main';
  loginRequired?: boolean;
};

export const ID_ROLES: IdRoleSpec[] = [
  {
    role: 'splashScreen',
    label: 'splash screen',
    aliases: ['splash-screen', 'splash'],
    group: 'launch',
  },
  {
    role: 'splashContinue',
    label: 'splash continue button',
    aliases: ['splash-continue', 'splash-next', 'get-started'],
    group: 'launch',
  },
  {
    role: 'onboardingScreen',
    label: 'onboarding screen',
    aliases: ['onboarding-screen', 'onboarding'],
    group: 'launch',
  },
  {
    role: 'onboardingSkip',
    label: 'onboarding skip button',
    aliases: ['onboarding-skip', 'skip-onboarding', 'skip'],
    group: 'launch',
  },
  {
    role: 'onboardingNext',
    label: 'onboarding next button',
    aliases: ['onboarding-next', 'onboarding-continue'],
    group: 'launch',
  },
  {
    role: 'loginScreen',
    label: 'login screen',
    aliases: ['login-screen', 'signin-screen', 'sign-in-screen'],
    group: 'login',
  },
  {
    role: 'loginEmail',
    label: 'login email field',
    aliases: [
      'login-email',
      'email-input',
      'email',
      'username',
      'login-username',
      'input-email',
    ],
    group: 'login',
    loginRequired: true,
  },
  {
    role: 'loginPassword',
    label: 'login password field',
    aliases: ['login-password', 'password-input', 'password', 'input-password'],
    group: 'login',
    loginRequired: true,
  },
  {
    role: 'loginSubmit',
    label: 'login submit button',
    aliases: [
      'login-submit',
      'login-button',
      'signin-button',
      'sign-in',
      'btn-login',
    ],
    group: 'login',
    loginRequired: true,
  },
  {
    role: 'loginError',
    label: 'login error message',
    aliases: ['login-error', 'auth-error', 'error-message', 'login-error-text'],
    group: 'login',
  },
  {
    role: 'loginGoRegister',
    label: 'go to register button',
    aliases: ['login-go-register', 'go-register', 'create-account'],
    group: 'login',
  },
  {
    role: 'loginForgot',
    label: 'forgot password button',
    aliases: ['login-forgot', 'forgot-password', 'forgot'],
    group: 'login',
  },
  {
    role: 'loginPhone',
    label: 'login phone field',
    aliases: [
      'login-phone',
      'phone-input',
      'phone-number',
      'mobile-input',
      'login-mobile',
    ],
    group: 'login',
  },
  {
    role: 'loginPhoneSubmit',
    label: 'phone login submit button',
    aliases: ['login-phone-submit', 'send-otp', 'continue-phone'],
    group: 'login',
  },
  {
    role: 'otpScreen',
    label: 'OTP screen',
    aliases: ['otp-screen', 'otp', 'verify-otp-screen', 'verification-screen'],
    group: 'otp',
  },
  {
    role: 'otpInput',
    label: 'OTP field',
    aliases: [
      'otp-input',
      'otp-code',
      'otp-field',
      'verification-code',
      'code-input',
    ],
    group: 'otp',
  },
  {
    role: 'otpSubmit',
    label: 'OTP submit button',
    aliases: ['otp-submit', 'otp-verify', 'verify-otp', 'verify-code'],
    group: 'otp',
  },
  {
    role: 'otpError',
    label: 'OTP error message',
    aliases: ['otp-error', 'otp-error-text', 'verification-error'],
    group: 'otp',
  },
  {
    role: 'registerScreen',
    label: 'register screen',
    aliases: ['register-screen', 'signup-screen', 'sign-up-screen'],
    group: 'register',
  },
  {
    role: 'registerName',
    label: 'register name field',
    aliases: ['register-name', 'signup-name', 'full-name', 'name'],
    group: 'register',
  },
  {
    role: 'registerEmail',
    label: 'register email field',
    aliases: ['register-email', 'signup-email'],
    group: 'register',
  },
  {
    role: 'registerPassword',
    label: 'register password field',
    aliases: ['register-password', 'signup-password'],
    group: 'register',
  },
  {
    role: 'registerConfirm',
    label: 'register confirm password field',
    aliases: ['register-confirm', 'confirm-password', 'signup-confirm'],
    group: 'register',
  },
  {
    role: 'registerSubmit',
    label: 'register submit button',
    aliases: ['register-submit', 'signup-submit', 'create-account-submit'],
    group: 'register',
  },
  {
    role: 'registerError',
    label: 'register error message',
    aliases: ['register-error', 'signup-error'],
    group: 'register',
  },
  {
    role: 'registerGoLogin',
    label: 'back to login button',
    aliases: ['register-go-login', 'back-to-login'],
    group: 'register',
  },
  {
    role: 'forgotScreen',
    label: 'forgot password screen',
    aliases: ['forgot-screen'],
    group: 'forgot',
  },
  {
    role: 'forgotEmail',
    label: 'forgot password email field',
    aliases: ['forgot-email'],
    group: 'forgot',
  },
  {
    role: 'forgotSubmit',
    label: 'forgot password submit button',
    aliases: ['forgot-submit'],
    group: 'forgot',
  },
  {
    role: 'forgotSuccess',
    label: 'forgot password success message',
    aliases: ['forgot-success'],
    group: 'forgot',
  },
  {
    role: 'forgotBack',
    label: 'forgot password back button',
    aliases: ['forgot-back'],
    group: 'forgot',
  },
  {
    role: 'homeScreen',
    label: 'home screen after login',
    aliases: ['home-screen', 'home', 'dashboard', 'main-screen'],
    group: 'main',
  },
  {
    role: 'homeScroll',
    label: 'home scroll view',
    aliases: ['home-scroll', 'home-list'],
    group: 'main',
  },
  {
    role: 'tabHome',
    label: 'home tab',
    aliases: ['tab-home'],
    group: 'main',
  },
  {
    role: 'tabSearch',
    label: 'search tab',
    aliases: ['tab-search'],
    group: 'main',
  },
  {
    role: 'tabFeed',
    label: 'feed tab',
    aliases: ['tab-feed'],
    group: 'main',
  },
  {
    role: 'tabProfile',
    label: 'profile tab',
    aliases: ['tab-profile'],
    group: 'main',
  },
  {
    role: 'tabSettings',
    label: 'settings tab',
    aliases: ['tab-settings'],
    group: 'main',
  },
  {
    role: 'searchScreen',
    label: 'search screen',
    aliases: ['search-screen'],
    group: 'main',
  },
  {
    role: 'searchInput',
    label: 'search input',
    aliases: ['search-input', 'search'],
    group: 'main',
  },
  {
    role: 'feedScreen',
    label: 'feed screen',
    aliases: ['feed-screen'],
    group: 'main',
  },
  {
    role: 'feedList',
    label: 'feed list',
    aliases: ['feed-list', 'feed-scroll'],
    group: 'main',
  },
  {
    role: 'profileScreen',
    label: 'profile screen',
    aliases: ['profile-screen'],
    group: 'main',
  },
  {
    role: 'profileEdit',
    label: 'edit profile button',
    aliases: ['profile-edit', 'edit-profile'],
    group: 'main',
  },
  {
    role: 'profileLogout',
    label: 'logout button',
    aliases: ['profile-logout', 'logout', 'sign-out'],
    group: 'main',
  },
  {
    role: 'editProfileScreen',
    label: 'edit profile screen',
    aliases: ['edit-profile-screen'],
    group: 'main',
  },
  {
    role: 'editBio',
    label: 'edit bio field',
    aliases: ['edit-bio', 'profile-bio'],
    group: 'main',
  },
  {
    role: 'editSave',
    label: 'save profile button',
    aliases: ['edit-save', 'profile-save'],
    group: 'main',
  },
  {
    role: 'settingsScreen',
    label: 'settings screen',
    aliases: ['settings-screen'],
    group: 'main',
  },
  {
    role: 'settingsNotifications',
    label: 'notifications toggle',
    aliases: ['settings-notifications'],
    group: 'main',
  },
  {
    role: 'settingsDark',
    label: 'dark mode toggle',
    aliases: ['settings-dark'],
    group: 'main',
  },
  {
    role: 'settingsScroll',
    label: 'settings scroll view',
    aliases: ['settings-scroll'],
    group: 'main',
  },
];

export function normalizeId(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function detectRole(
  testIDs: string[],
  spec: IdRoleSpec
): string | undefined {
  const byNormalized = new Map(
    testIDs.map((id) => [normalizeId(id), id] as const)
  );
  for (const alias of spec.aliases) {
    const match = byNormalized.get(normalizeId(alias));
    if (match) {
      return match;
    }
  }
  return undefined;
}

export function detectIds(testIDs: string[]): IdMap {
  const ids: IdMap = {};
  for (const spec of ID_ROLES) {
    const match = detectRole(testIDs, spec);
    if (match) {
      ids[spec.role] = match;
    }
  }
  return ids;
}

export function mergeIds(...maps: Array<IdMap | undefined>): IdMap {
  const merged: IdMap = {};
  for (const map of maps) {
    if (!map) {
      continue;
    }
    for (const spec of ID_ROLES) {
      const value = map[spec.role]?.trim();
      if (value) {
        merged[spec.role] = value;
      }
    }
    for (const [key, raw] of Object.entries(map)) {
      const value = raw?.trim();
      if (value && !merged[key]) {
        merged[key] = value;
      }
    }
  }
  return merged;
}

export function resolveIds(report: ReviewReport, configured?: IdMap): IdMap {
  return mergeIds(detectIds(report.testIDs), configured);
}

export function hasEmailLogin(ids: IdMap): boolean {
  return Boolean(ids.loginEmail && ids.loginPassword && ids.loginSubmit);
}

export function hasPhoneLogin(ids: IdMap): boolean {
  return Boolean(ids.loginPhone && (ids.loginPhoneSubmit || ids.loginSubmit));
}

export function idVarName(role: IdRole): string {
  return `ID_${role.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`;
}

export function idsToVars(ids: IdMap): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const spec of ID_ROLES) {
    const value = ids[spec.role];
    if (value) {
      vars[idVarName(spec.role)] = value;
    }
  }
  return vars;
}

export function rolesToPrompt(
  report: ReviewReport,
  ids: IdMap,
  options: { all?: boolean } = {}
): IdRoleSpec[] {
  return ID_ROLES.filter((spec) => {
    if (ids[spec.role]) {
      return false;
    }
    if (options.all) {
      return spec.group === 'login' || spec.loginRequired;
    }
    if (spec.group === 'login') {
      return report.hasLogin || spec.loginRequired === true;
    }
    if (spec.group === 'register') {
      return report.hasRegister;
    }
    if (spec.group === 'otp') {
      return (
        report.hasOtp ||
        report.testIDs.some((id) => normalizeId(id).includes('otp'))
      );
    }
    if (spec.group === 'forgot') {
      return report.testIDs.some((id) => normalizeId(id).includes('forgot'));
    }
    if (spec.group === 'launch') {
      return report.testIDs.some((id) => {
        const normalized = normalizeId(id);
        return (
          normalized.includes('splash') || normalized.includes('onboarding')
        );
      });
    }
    return report.hasTabs || report.hasScroll || report.hasNavigation;
  });
}
