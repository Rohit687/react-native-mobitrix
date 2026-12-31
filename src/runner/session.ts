import { planValueRuns } from '../values';
import { interpolate } from '../fsutil';
import { idsToVars } from '../ids';
import { info } from '../log';
import type {
  CaseResult,
  PlatformName,
  RunTarget,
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
  reverseAndroidPort,
  scrollAndroid,
  tapAndroid,
  typeAndroid,
} from './android';
import { sleep, spawnBackground, waitFor } from './exec';
import {
  detectDevelopmentTeam,
  ensureIosTarget,
  IosDriver,
  lanIPv4,
  launchIosApp,
  packageRootFromModule,
} from './ios';
import { runOrThrow } from './exec';

export async function runPlatform(options: {
  platform: PlatformName;
  config: MobitrixConfig;
  cases: TestCase[];
  vars: Record<string, string>;
  skipBuild?: boolean;
  target?: RunTarget;
  udid?: string;
  serial?: string;
}): Promise<CaseResult[]> {
  const { platform, config, cases, vars } = options;
  if (platform === 'ios') {
    return runIos(config, cases, vars, options);
  }
  return runAndroid(config, cases, vars, options);
}

async function runIos(
  config: MobitrixConfig,
  cases: TestCase[],
  vars: Record<string, string>,
  options: {
    skipBuild?: boolean;
    target?: RunTarget;
    udid?: string;
  }
): Promise<CaseResult[]> {
  if (!config.ios.bundleId) {
    throw new Error('ios.bundleId is missing in mobitrix.config.json');
  }
  const target = await ensureIosTarget({
    simulator: config.ios.simulator,
    udid: options.udid ?? config.ios.udid,
    deviceName: config.ios.device,
    target: options.target ?? 'auto',
  });
  info(
    target.kind === 'device'
      ? `Using iOS device ${target.name} (${target.udid})`
      : `Using iOS simulator ${target.name}`
  );
  if (target.kind === 'device') {
    const host = lanIPv4();
    info(
      host
        ? `Keep the iPhone and this Mac on the same Wi-Fi so Metro is reachable at ${host}:${config.metroPort}`
        : 'Keep the iPhone and this Mac on the same Wi-Fi so the debug app can reach Metro'
    );
  }
  await ensureMetro(config);
  if (!options.skipBuild) {
    info('Building and installing the iOS app');
    const buildArgs =
      target.kind === 'device'
        ? [
            'react-native',
            'run-ios',
            '--device',
            target.name,
            '--udid',
            target.udid,
            '--no-packager',
            '--port',
            String(config.metroPort),
          ]
        : [
            'react-native',
            'run-ios',
            '--simulator',
            target.name || config.ios.simulator || 'iPhone 17 Pro',
            '--udid',
            target.udid,
            '--no-packager',
            '--port',
            String(config.metroPort),
          ];
    await runOrThrow('npx', buildArgs, {
      cwd: config.appDir,
      timeoutMs: 15 * 60 * 1000,
    });
  } else {
    await launchIosApp(target.udid, config.ios.bundleId, target.kind);
  }

  const developmentTeam =
    target.kind === 'device'
      ? await detectDevelopmentTeam(config.appDir, config.ios.developmentTeam)
      : undefined;
  const driver = new IosDriver(
    target.udid,
    config.ios.bundleId,
    packageRootFromModule(import.meta.url),
    target.kind,
    developmentTeam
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
  options: {
    skipBuild?: boolean;
    target?: RunTarget;
    serial?: string;
  }
): Promise<CaseResult[]> {
  if (!config.android.packageName) {
    throw new Error('android.packageName is missing in mobitrix.config.json');
  }
  info('Waiting for Android device or emulator');
  const device = await ensureAndroidDevice({
    avd: config.android.avd,
    serial: options.serial ?? config.android.serial,
    target:
      options.target === 'simulator' ? 'emulator' : (options.target ?? 'auto'),
  });
  info(
    device.kind === 'device'
      ? `Using Android device ${device.serial}`
      : `Using Android emulator ${device.serial}`
  );
  await ensureMetro(config);
  await reverseAndroidPort(config.metroPort);
  if (!options.skipBuild) {
    info('Building and installing the Android app');
    await runOrThrow(
      'npx',
      [
        'react-native',
        'run-android',
        '--device',
        device.serial,
        '--no-packager',
        '--port',
        String(config.metroPort),
      ],
      {
        cwd: config.appDir,
        timeoutMs: 15 * 60 * 1000,
      }
    );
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
