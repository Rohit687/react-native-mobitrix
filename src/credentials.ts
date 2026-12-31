import type { Credential, TestCase } from './types';

export function normalizeCredentials(
  value: unknown,
  fallback?: Partial<Credential>
): Credential[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  const credentials = items
    .map((item) => toCredential(item))
    .filter((item): item is Credential => Boolean(item));

  if (credentials.length === 0 && (fallback?.email || fallback?.password)) {
    credentials.push({
      email: fallback.email ?? '',
      password: fallback.password ?? '',
      name: fallback.name || 'Mobitrix User',
    });
  }

  return credentials.map((item) => ({
    email: item.email,
    password: item.password,
    name: item.name || 'Mobitrix User',
  }));
}

export function credentialsFromEnv(
  env: Record<string, string | undefined>
): Credential[] {
  if (env.MOBITRIX_CREDENTIALS) {
    try {
      return normalizeCredentials(JSON.parse(env.MOBITRIX_CREDENTIALS));
    } catch {
      throw new Error('MOBITRIX_CREDENTIALS must be a JSON array of accounts');
    }
  }

  const credentials: Credential[] = [];
  if (env.MOBITRIX_EMAIL || env.MOBITRIX_PASSWORD) {
    credentials.push({
      email: env.MOBITRIX_EMAIL ?? '',
      password: env.MOBITRIX_PASSWORD ?? '',
      name: env.MOBITRIX_NAME || 'Mobitrix User',
    });
  }

  for (let index = 2; index <= 20; index += 1) {
    const email = env[`MOBITRIX_EMAIL_${index}`];
    const password = env[`MOBITRIX_PASSWORD_${index}`];
    if (!email && !password) {
      break;
    }
    credentials.push({
      email: email ?? '',
      password: password ?? '',
      name: env[`MOBITRIX_NAME_${index}`] || `Mobitrix User ${index}`,
    });
  }

  return credentials;
}

export function primaryCredential(credentials: Credential[]): Credential {
  return (
    credentials[0] ?? {
      email: '',
      password: '',
      name: 'Mobitrix User',
    }
  );
}

export function credentialVars(
  credential: Credential,
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    ...extra,
    MOBITRIX_EMAIL: credential.email,
    MOBITRIX_PASSWORD: credential.password,
    MOBITRIX_NAME: credential.name,
    MOBITRIX_INVALID_EMAIL: 'not-an-email',
    MOBITRIX_UNKNOWN_EMAIL: 'unknown.user@example.com',
    MOBITRIX_WRONG_PASSWORD: `${credential.password || 'password'}-wrong`,
  };
}

export function isSessionCase(testCase: TestCase): boolean {
  if (typeof testCase.session === 'boolean') {
    return testCase.session;
  }

  const encoded = JSON.stringify(testCase.steps).toLowerCase();
  const name = testCase.name.toLowerCase();
  if (
    name.includes('register') ||
    name.includes('forgot') ||
    encoded.includes('register-') ||
    encoded.includes('forgot-') ||
    encoded.includes('login-error') ||
    encoded.includes('register-error') ||
    encoded.includes('mobitrix_wrong_password') ||
    encoded.includes('mobitrix_invalid_email') ||
    encoded.includes('mobitrix_unknown_email')
  ) {
    return false;
  }

  const usesLoginCredentials =
    encoded.includes('mobitrix_email') && encoded.includes('mobitrix_password');
  const reachesApp = testCase.steps.some(
    (step) =>
      (step.action === 'waitFor' ||
        step.action === 'expectVisible' ||
        step.action === 'tap') &&
      Boolean(
        step.testID &&
        /(home-screen|tab-|profile-screen|profile-logout|search-input)/.test(
          step.testID
        )
      )
  );

  return usesLoginCredentials && reachesApp;
}

export function planCredentialRuns(
  cases: TestCase[],
  credentials: Credential[],
  extraVars: Record<string, string> = {}
): Array<{ testCase: TestCase; vars: Record<string, string> }> {
  const accounts =
    credentials.length > 0 ? credentials : [primaryCredential(credentials)];
  const shared = cases.filter((testCase) => !isSessionCase(testCase));
  const session = cases.filter((testCase) => isSessionCase(testCase));
  const planned: Array<{ testCase: TestCase; vars: Record<string, string> }> =
    [];

  for (const testCase of shared) {
    planned.push({
      testCase,
      vars: credentialVars(accounts[0] ?? primaryCredential([]), extraVars),
    });
  }

  for (const account of accounts) {
    for (const testCase of session) {
      planned.push({
        testCase: {
          ...testCase,
          name:
            accounts.length > 1
              ? `${testCase.name} (${account.email})`
              : testCase.name,
        },
        vars: credentialVars(account, extraVars),
      });
    }
  }

  return planned;
}

function toCredential(value: unknown): Credential | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const item = value as Record<string, unknown>;
  const email = typeof item.email === 'string' ? item.email.trim() : '';
  const password = typeof item.password === 'string' ? item.password : '';
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (!email && !password) {
    return undefined;
  }
  return { email, password, name };
}
