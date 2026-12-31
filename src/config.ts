import path from 'node:path';
import { exists, loadEnvFile, readText } from './fsutil';
import type { TestrixConfig } from './types';

const DEFAULTS: TestrixConfig = {
  appDir: '.',
  testsDir: 'e2e',
  outputDir: 'testrix-report',
  metroPort: 8081,
  credentials: {
    email: 'demo@testrix.app',
    password: 'Password123!',
    name: 'Testrix Demo',
  },
  ios: {
    bundleId: '',
    scheme: '',
  },
  android: {
    packageName: '',
    activity: '.MainActivity',
  },
};

export function loadConfig(cwd: string, appDirFlag?: string): TestrixConfig {
  const configPath = findConfig(cwd, appDirFlag);
  const baseDir = configPath ? path.dirname(configPath) : cwd;
  const fileConfig = configPath
    ? (JSON.parse(readText(configPath)) as Partial<TestrixConfig>)
    : {};

  const env = {
    ...loadEnvFile(path.join(baseDir, '.env')),
    ...loadEnvFile(path.join(baseDir, '.env.example')),
    ...process.env,
  } as Record<string, string>;

  const merged: TestrixConfig = {
    ...DEFAULTS,
    ...fileConfig,
    credentials: {
      ...DEFAULTS.credentials,
      ...fileConfig.credentials,
      email:
        env.TESTRIX_EMAIL ||
        fileConfig.credentials?.email ||
        DEFAULTS.credentials.email,
      password:
        env.TESTRIX_PASSWORD ||
        fileConfig.credentials?.password ||
        DEFAULTS.credentials.password,
      name:
        env.TESTRIX_NAME ||
        fileConfig.credentials?.name ||
        DEFAULTS.credentials.name,
    },
    ios: { ...DEFAULTS.ios, ...fileConfig.ios },
    android: { ...DEFAULTS.android, ...fileConfig.android },
  };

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

function findConfig(cwd: string, appDirFlag?: string): string | undefined {
  const candidates = [
    appDirFlag ? path.resolve(cwd, appDirFlag, 'testrix.config.json') : '',
    path.resolve(cwd, 'testrix.config.json'),
    path.resolve(cwd, 'example', 'testrix.config.json'),
  ].filter(Boolean);

  return candidates.find((candidate) => exists(candidate));
}
