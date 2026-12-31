import { planValueRuns } from '../values';
import { interpolate } from '../fsutil';
import { idsToVars } from '../ids';
import { info } from '../log';
import type {
  CaseResult,
  PlatformName,
  TestCase,
  TestStep,
  MobitrixConfig,
} from '../types';
import {
  androidHas,
  androidText,
  backAndroid,
  clearAndroid,
  ensureAndroidDevice,
  hideAndroidKeyboard,
  launchAndroidApp,
  scrollAndroid,
  tapAndroid,
  typeAndroid,
} from './android';
import { sleep, spawnBackground, waitFor } from './exec';
import {
  ensureIosSimulator,
  IosDriver,
  launchIosApp,
  packageRootFromModule,
} from './ios';
import { runCommand, runOrThrow } from './exec';

export async function runPlatform(options: {
  platform: PlatformName;
  config: MobitrixConfig;
  cases: TestCase[];
  vars: Record<string, string>;
  skipBuild?: boolean;
}): Promise<CaseResult[]> {
  const { platform, config, cases, vars } = options;
  if (platform === 'ios') {
    return runIos(config, cases, vars, options.skipBuild);
  }
  return runAndroid(config, cases, vars, options.skipBuild);
}

async function runIos(
  config: MobitrixConfig,
  cases: TestCase[],
  vars: Record<string, string>,
  skipBuild?: boolean
): Promise<CaseResult[]> {
  if (!config.ios.bundleId) {
    throw new Error('ios.bundleId is missing in mobitrix.config.json');
  }
  info('Booting iOS simulator');
  const udid = await ensureIosSimulator(config.ios.simulator);
  await ensureMetro(config);
  if (!skipBuild) {
    info('Building and installing the iOS app');
    await runOrThrow(
      'npx',
      [
        'react-native',
        'run-ios',
        '--simulator',
        config.ios.simulator ?? 'iPhone 17 Pro',
        '--no-packager',
      ],
      { cwd: config.appDir, timeoutMs: 15 * 60 * 1000 }
    );
  } else {
    await launchIosApp(udid, config.ios.bundleId);
  }

  const driver = new IosDriver(
    udid,
    config.ios.bundleId,
    packageRootFromModule(import.meta.url)
  );
  info('Starting iOS UI driver');
  await driver.start();
  try {
    const results: CaseResult[] = [];
    for (const planned of planValueRuns(cases, config, vars)) {
      results.push(
        await runCase('ios', planned.testCase, planned.vars, driver, config)
      );
    }
    return results;
  } finally {
    await driver.stop();
  }
}

async function runAndroid(
  config: MobitrixConfig,
  cases: TestCase[],
  vars: Record<string, string>,
  skipBuild?: boolean
): Promise<CaseResult[]> {
  if (!config.android.packageName) {
    throw new Error('android.packageName is missing in mobitrix.config.json');
  }
  info('Waiting for Android device or emulator');
  await ensureAndroidDevice(config.android.avd);
  await ensureMetro(config);
  await runCommand('adb', [
    'reverse',
    `tcp:${config.metroPort}`,
    `tcp:${config.metroPort}`,
  ]);
  if (!skipBuild) {
    info('Building and installing the Android app');
    await runOrThrow('npx', ['react-native', 'run-android', '--no-packager'], {
      cwd: config.appDir,
      timeoutMs: 15 * 60 * 1000,
    });
  } else {
    await launchAndroidApp(config.android.packageName, config.android.activity);
  }

  const results: CaseResult[] = [];
  for (const planned of planValueRuns(cases, config, vars)) {
    results.push(
      await runCase(
        'android',
        planned.testCase,
        planned.vars,
        undefined,
        config
      )
    );
  }
  return results;
}

async function runCase(
  platform: PlatformName,
  testCase: TestCase,
  vars: Record<string, string>,
  iosDriver?: IosDriver,
  config?: MobitrixConfig
): Promise<CaseResult> {
  info(`${platform}: ${testCase.name}`);
  const steps: CaseResult['steps'] = [];
  try {
    for (const step of testCase.steps) {
      await runStep(platform, step, vars, iosDriver, config);
      steps.push({ action: step.action, ok: true, detail: step.testID });
    }
    return { name: testCase.name, platform, ok: true, steps };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    steps.push({
      action: testCase.steps[steps.length]?.action ?? 'launch',
      ok: false,
      detail: message,
    });
    return { name: testCase.name, platform, ok: false, steps, error: message };
  }
}

async function runStep(
  platform: PlatformName,
  step: TestStep,
  vars: Record<string, string>,
  iosDriver?: IosDriver,
  config?: MobitrixConfig
): Promise<void> {
  const resolvedVars = {
    ...idsToVars(config?.ids ?? {}),
    ...vars,
  };
  const testID = step.testID
    ? interpolate(step.testID, resolvedVars)
    : undefined;
  const text =
    step.text != null ? interpolate(step.text, resolvedVars) : undefined;
  const timeoutMs = step.timeoutMs ?? 12000;

  if (platform === 'ios') {
    if (!iosDriver) {
      throw new Error('iOS driver is not running');
    }
    await iosDriver.command({
      action: step.action,
      testID,
      text,
      direction: step.direction ?? 'down',
      timeoutMs,
      ms: step.ms ?? 500,
      name: step.name,
    });
    return;
  }

  switch (step.action) {
    case 'launch':
    case 'relaunch':
      if (config?.android.packageName) {
        await launchAndroidApp(
          config.android.packageName,
          config.android.activity
        );
      }
      return;
    case 'sleep':
      await sleep(step.ms ?? 500);
      return;
    case 'waitFor':
    case 'expectVisible':
      await waitFor(() => androidHas(testID ?? ''), timeoutMs);
      return;
    case 'expectNotVisible':
      if (await androidHas(testID ?? '')) {
        throw new Error(`Expected "${testID}" to be hidden`);
      }
      return;
    case 'expectText': {
      const actual = await androidText(testID ?? '');
      if (!actual.includes(text ?? '')) {
        throw new Error(
          `Expected "${testID}" to contain "${text}", got "${actual}"`
        );
      }
      return;
    }
    case 'tap':
      await tapAndroid(testID ?? '');
      await sleep(250);
      return;
    case 'type':
      await typeAndroid(testID ?? '', text ?? '');
      return;
    case 'clear':
      await clearAndroid(testID ?? '');
      return;
    case 'scroll':
    case 'swipe':
      await scrollAndroid(step.direction ?? 'down');
      return;
    case 'back':
      await backAndroid();
      return;
    case 'hideKeyboard':
      await hideAndroidKeyboard();
      return;
    case 'screenshot':
      return;
    default:
      throw new Error(`Unsupported action ${step.action}`);
  }
}

async function ensureMetro(config: MobitrixConfig): Promise<void> {
  if (await metroAlive(config.metroPort)) {
    return;
  }
  info(`Starting Metro on port ${config.metroPort}`);
  spawnBackground(
    'npx',
    ['react-native', 'start', '--port', String(config.metroPort)],
    {
      cwd: config.appDir,
    }
  );
  await waitFor(() => metroAlive(config.metroPort), 60000, 500);
}

async function metroAlive(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/status`);
    return response.ok;
  } catch {
    return false;
  }
}
