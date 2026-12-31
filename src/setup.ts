import path from 'node:path';
import { normalizeCredentials, primaryCredential } from './credentials';
import { writeText } from './fsutil';
import {
  detectIds,
  hasEmailLogin,
  hasPhoneLogin,
  ID_ROLES,
  mergeIds,
  resolveIds,
  rolesToPrompt,
} from './ids';
import { info, warn } from './log';
import { ask, askSecret, askYes, canPrompt } from './prompt';
import { mergeValueMaps, normalizeValues, valuesToConfigMap } from './values';
import type { Credential, IdMap, ReviewReport, MobitrixConfig } from './types';

export type SetupFlags = {
  email?: string;
  password?: string;
  name?: string;
  yes?: boolean;
  persist?: boolean;
  askIds?: boolean;
};

export async function resolveSetup(
  config: MobitrixConfig,
  report: ReviewReport,
  flags: SetupFlags = {}
): Promise<MobitrixConfig> {
  const prompt = !flags.yes && canPrompt();
  const detected = detectIds(report.testIDs);
  let ids = resolveIds(report, config.ids);

  if (prompt) {
    ids = await promptMissingIds(
      report,
      ids,
      detected,
      config.ids,
      Boolean(flags.askIds || flags.persist)
    );
  }

  let credentials = normalizeCredentials(config.credentials);
  const first = {
    ...primaryCredential(credentials),
    email: flags.email || primaryCredential(credentials).email,
    password: flags.password || primaryCredential(credentials).password,
    name: flags.name || primaryCredential(credentials).name,
  };

  if (needsLogin(report, ids) && (hasEmailLogin(ids) || !hasPhoneLogin(ids))) {
    if (!first.email && prompt) {
      first.email = await ask('Login email');
    }
    if (!first.password && prompt) {
      first.password = await askSecret('Login password');
    }
    if (!first.name && prompt) {
      first.name =
        (await ask('Display name', 'Mobitrix User')) || 'Mobitrix User';
    }
  }

  if (!first.name) {
    first.name = 'Mobitrix User';
  }

  credentials = [
    first,
    ...credentials.slice(1).map((item) => ({
      ...item,
      name: item.name || 'Mobitrix User',
    })),
  ].filter((item) => item.email || item.password);

  if (prompt && flags.persist && needsLogin(report, ids)) {
    credentials = await promptMoreCredentials(credentials);
  }

  let values = mergeValueMaps(normalizeValues(config.values));
  delete values.OTP;
  if (hasPhoneLogin(ids) && !values.PHONE?.[0] && prompt) {
    const phone = await ask('Login phone number');
    if (phone) {
      values.PHONE = [phone];
    }
  }
  let api = { ...config.api };
  if (
    prompt &&
    (flags.persist ||
      (Boolean(ids.otpInput) && !api.otp?.path) ||
      (needsLogin(report, ids) && !api.baseUrl))
  ) {
    api = await promptApiSetup(api, Boolean(ids.otpInput));
  }
  if (prompt && flags.persist) {
    values = await promptMoreValues(values);
  }

  if (needsLogin(report, ids)) {
    if (hasEmailLogin(ids) || !hasPhoneLogin(ids)) {
      if (
        credentials.length === 0 ||
        credentials.some((item) => !item.email || !item.password)
      ) {
        throw new Error(
          'Login email and password are required. Pass --email and --password, set MOBITRIX_EMAIL and MOBITRIX_PASSWORD, add a credentials array in mobitrix.config.json, or run in a terminal to enter them.'
        );
      }
    }
    if (hasPhoneLogin(ids) && !values.PHONE?.[0]) {
      throw new Error(
        'Login phone number is required. Add "phone" in config values, set MOBITRIX_PHONE, or run in a terminal to enter it.'
      );
    }
    const missing = missingLoginIds(ids);
    if (missing.length > 0) {
      throw new Error(
        `Missing login testID value(s): ${missing.join(', ')}. Add them to mobitrix.config.json under "ids", or run in a terminal to enter them.`
      );
    }
  }

  const next: MobitrixConfig = {
    ...config,
    credentials,
    values: valuesToConfigMap(values),
    ids,
    api,
  };

  if (flags.persist) {
    writeConfig(next);
    writeEnv(next);
  }

  return next;
}

export function writeConfig(config: MobitrixConfig): string {
  const filePath = path.join(config.appDir, 'mobitrix.config.json');
  const payload = {
    appDir: '.',
    testsDir: path.relative(config.appDir, config.testsDir) || 'e2e',
    outputDir:
      path.relative(config.appDir, config.outputDir) || 'mobitrix-report',
    metroPort: config.metroPort,
    credentials: config.credentials.map((item) => ({
      email: item.email,
      name: item.name,
    })),
    values: config.values,
    ids: config.ids,
    ios: config.ios,
    android: config.android,
    api: config.api,
    permissions: config.permissions,
    flows: config.flows,
    screens: config.screens,
    jira: config.jira,
  };
  writeText(filePath, `${JSON.stringify(payload, null, 2)}\n`);
  info(`Wrote ${filePath}`);
  return filePath;
}

function needsLogin(report: ReviewReport, ids: IdMap): boolean {
  return Boolean(report.hasLogin || hasEmailLogin(ids) || hasPhoneLogin(ids));
}

function missingLoginIds(ids: IdMap): string[] {
  if (hasPhoneLogin(ids) && !hasEmailLogin(ids)) {
    return ids.loginPhone ? [] : ['loginPhone'];
  }
  return ID_ROLES.filter((spec) => spec.loginRequired && !ids[spec.role]).map(
    (spec) => spec.role
  );
}

function writeEnv(config: MobitrixConfig): void {
  const filePath = path.join(config.appDir, '.env');
  const lines = config.credentials.flatMap((item, index) => {
    const suffix = index === 0 ? '' : `_${index + 1}`;
    return [
      `MOBITRIX_EMAIL${suffix}=${item.email}`,
      `MOBITRIX_PASSWORD${suffix}=${item.password}`,
      `MOBITRIX_NAME${suffix}=${item.name}`,
    ];
  });
  if (config.api?.baseUrl) {
    lines.push(`MOBITRIX_API_BASE=${config.api.baseUrl}`);
  }
  if (config.api?.otp?.path) {
    lines.push(`MOBITRIX_OTP_PATH=${config.api.otp.path}`);
  }
  if (config.api?.session?.path) {
    lines.push(`MOBITRIX_SESSION_PATH=${config.api.session.path}`);
  }
  const phone = config.values.phone ?? config.values.PHONE;
  const phoneValue = Array.isArray(phone) ? phone[0] : phone;
  if (phoneValue) {
    lines.push(`MOBITRIX_PHONE=${phoneValue}`);
  }
  writeText(filePath, `${lines.join('\n')}\n`);
  info(`Wrote ${filePath}`);
}

async function promptApiSetup(
  api: NonNullable<MobitrixConfig['api']>,
  hasOtp: boolean
): Promise<NonNullable<MobitrixConfig['api']>> {
  const next = { ...api };
  info(
    'Mobitrix can call your API during the test. Press Enter to skip any question.'
  );
  const baseUrl = await ask(
    'API website address (example: https://api.yourapp.com)',
    next.baseUrl
  );
  if (baseUrl) {
    next.baseUrl = baseUrl.replace(/\/+$/, '');
  }
  if (hasOtp) {
    const otpPath = await ask(
      'After login, which path returns the current OTP?',
      next.otp?.path || '/test/otp?email=${MOBITRIX_EMAIL}'
    );
    if (otpPath) {
      const field = await ask(
        'Which field in that API response is the OTP?',
        next.otp?.save?.MOBITRIX_OTP || 'otp'
      );
      next.otp = {
        method: next.otp?.method || 'GET',
        path: otpPath,
        save: { MOBITRIX_OTP: field || 'otp' },
      };
    }
  }
  const sessionPath = await ask(
    'After login, which path checks the signed-in user? Example: /me',
    next.session?.path
  );
  if (sessionPath) {
    next.session = {
      method: next.session?.method || 'GET',
      path: sessionPath,
    };
  }
  return next;
}

async function promptMoreValues(
  values: Record<string, string[]>
): Promise<Record<string, string[]>> {
  const next = { ...values };
  while (await askYes('Add values for another key')) {
    const key = await ask('Key name (example: search, bio, phone)');
    const raw = await ask('Values, separated by commas');
    const list = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (!key || list.length === 0) {
      warn('Skipped a key because the name or values were empty.');
      continue;
    }
    next[key.replace(/^MOBITRIX_/i, '').toUpperCase()] = list;
  }
  return next;
}

async function promptMoreCredentials(
  credentials: Credential[]
): Promise<Credential[]> {
  const next = [...credentials];
  while (await askYes('Add another login account')) {
    const email = await ask(`Login email ${next.length + 1}`);
    const password = await askSecret(`Login password ${next.length + 1}`);
    const name =
      (await ask(
        `Display name ${next.length + 1}`,
        `Mobitrix User ${next.length + 1}`
      )) || `Mobitrix User ${next.length + 1}`;
    if (!email || !password) {
      warn('Skipped an account because email or password was empty.');
      continue;
    }
    next.push({ email, password, name });
  }
  return next;
}

async function promptMissingIds(
  report: ReviewReport,
  ids: IdMap,
  detected: IdMap,
  configured: IdMap | undefined,
  askOptional: boolean
): Promise<IdMap> {
  const next = { ...ids };
  const missing = rolesToPrompt(report, configured ?? {}, {
    all: !report.hasLogin && report.testIDs.length === 0,
  }).filter((spec) => {
    if (configured?.[spec.role]) {
      return false;
    }
    if (askOptional) {
      return true;
    }
    return Boolean(spec.loginRequired && !next[spec.role]);
  });

  if (missing.length === 0) {
    return next;
  }

  info('Enter a testID to use it. Press Enter to keep the detected value.');
  for (const spec of missing) {
    const suggested = next[spec.role] || detected[spec.role] || '';
    const required = spec.loginRequired && needsLogin(report, next);
    const answer = await ask(
      `testID for ${spec.label}${required ? '' : ' (optional)'}`,
      suggested || undefined
    );
    if (answer) {
      next[spec.role] = answer;
    } else if (required) {
      warn(`No testID given for ${spec.label}.`);
    }
  }

  return mergeIds(next);
}
