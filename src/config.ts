import path from 'node:path';
import {
  credentialsFromEnv,
  normalizeCredentials,
  primaryCredential,
} from './credentials';
import { exists, loadEnvFile, readText } from './fsutil';
import { mergeValueMaps, normalizeValues, valuesFromEnv } from './values';
import type { Credential, MobitrixConfig, ValueMap } from './types';

type FileConfig = Partial<Omit<MobitrixConfig, 'credentials' | 'values'>> & {
  credentials?: Credential | Credential[];
  values?: ValueMap;
};

const DEFAULTS: MobitrixConfig = {
  appDir: '.',
  testsDir: 'e2e',
  outputDir: 'mobitrix-report',
  metroPort: 8081,
  credentials: [],
  values: {},
  ids: {},
  ios: {
    bundleId: '',
    scheme: '',
  },
  android: {
    packageName: '',
    activity: '.MainActivity',
  },
  api: {},
  permissions: true,
};

export function loadConfig(cwd: string, appDirFlag?: string): MobitrixConfig {
  const configPath = findConfig(cwd, appDirFlag);
  const baseDir = configPath ? path.dirname(configPath) : cwd;
  const fileConfig = configPath
    ? (JSON.parse(readText(configPath)) as FileConfig)
    : {};

  const env = {
    ...loadEnvFile(path.join(baseDir, '.env')),
    ...loadEnvFile(path.join(baseDir, '.env.example')),
    ...process.env,
  } as Record<string, string>;

  const merged: MobitrixConfig = {
    ...DEFAULTS,
    ...fileConfig,
    credentials: resolveCredentials(fileConfig.credentials, env),
    values: mergeValueMaps(
      normalizeValues(DEFAULTS.values),
      normalizeValues(fileConfig.values),
      valuesFromEnv(env)
    ),
    ids: {
      ...DEFAULTS.ids,
      ...fileConfig.ids,
    },
    ios: { ...DEFAULTS.ios, ...fileConfig.ios },
    android: { ...DEFAULTS.android, ...fileConfig.android },
    api: { ...DEFAULTS.api, ...fileConfig.api },
  };

  if (env.MOBITRIX_API_BASE) {
    merged.api = { ...merged.api, baseUrl: env.MOBITRIX_API_BASE };
  }
  if (env.MOBITRIX_OTP_PATH) {
    merged.api = {
      ...merged.api,
      otp: {
        method: merged.api?.otp?.method ?? 'GET',
        path: env.MOBITRIX_OTP_PATH,
        save: merged.api?.otp?.save ?? { MOBITRIX_OTP: 'otp' },
      },
    };
  }
  if (env.MOBITRIX_SESSION_PATH) {
    merged.api = {
      ...merged.api,
      session: {
        method: merged.api?.session?.method ?? 'GET',
        path: env.MOBITRIX_SESSION_PATH,
      },
    };
  }

  merged.appDir = appDirFlag
    ? path.resolve(cwd, appDirFlag)
    : path.resolve(baseDir, merged.appDir);
  merged.testsDir = path.isAbsolute(merged.testsDir)
    ? merged.testsDir
    : path.resolve(merged.appDir, merged.testsDir);
  merged.outputDir = path.isAbsolute(merged.outputDir)
    ? merged.outputDir
    : path.resolve(merged.appDir, merged.outputDir);
  return merged;
}

function resolveCredentials(
  fileCredentials: Credential | Credential[] | undefined,
  env: Record<string, string>
): Credential[] {
  const fromFile = normalizeCredentials(fileCredentials);
  const fromEnv = credentialsFromEnv(env);

  if (env.MOBITRIX_CREDENTIALS) {
    return fromEnv;
  }

  if (fromEnv.length === 0) {
    return fromFile;
  }

  const merged =
    fromFile.length > 0 ? fromFile.map((item) => ({ ...item })) : [];
  fromEnv.forEach((item, index) => {
    const current = merged[index] ?? primaryCredential([]);
    merged[index] = {
      email: item.email || current.email,
      password: item.password || current.password,
      name: item.name || current.name,
    };
  });
  return merged.filter((item) => item.email || item.password);
}

function findConfig(cwd: string, appDirFlag?: string): string | undefined {
  const candidates = [
    appDirFlag ? path.resolve(cwd, appDirFlag, 'mobitrix.config.json') : '',
    path.resolve(cwd, 'mobitrix.config.json'),
    path.resolve(cwd, 'example', 'mobitrix.config.json'),
  ].filter(Boolean);

  return candidates.find((candidate) => exists(candidate));
}
