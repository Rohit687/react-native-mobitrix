import path from 'node:path';
import { fetchLiveOtp, runApiStep } from '../api';
import { planValueRuns } from '../values';
import { interpolate } from '../fsutil';
import { idsToVars } from '../ids';
import {
  detectFlicker,
  detectOverlayIssue,
  fatalIssue,
  isBlankScreen,
  issueScreenshotName,
  makeIssue,
  screenFromNodes,
  visibleLabels,
} from '../issues';
import { info, warn } from '../log';
import { ask, canPrompt } from '../prompt';
import type {
  CaseResult,
  PlatformName,
  RunTarget,
  RuntimeIssue,
  TestCase,
  TestStep,
  UiNode,
  MobitrixConfig,
} from '../types';
import {
  androidAppRunning,
  androidHas,
  androidIssueLog,
  androidText,
  backAndroid,
  captureAndroidScreenshot,
  clearAndroid,
  consumeAndroidOverlay,
  ensureAndroidDevice,
  hideAndroidKeyboard,
  inspectAndroidNodes,
  launchAndroidApp,
  allowAndroidPermission,
  dismissAndroidAlert,
  dismissAndroidBiometric,
  openAndroidUrl,
  reverseAndroidPort,
  scrollAndroid,
  tapAndroid,
  tapAndroidText,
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
  const issues: RuntimeIssue[] = [];
  let screen = 'unknown-screen';
  try {
    for (const [index, step] of testCase.steps.entries()) {
      await runStep(platform, step, vars, iosDriver, config);
      const found = await inspectStep({
        platform,
        testCase,
        step,
        stepIndex: index + 1,
        screen,
        iosDriver,
        config,
        issueCount: issues.length,
      });
      screen = found.screen;
      issues.push(...found.issues);
      const fatal = found.issues.find((issue) => fatalIssue(issue.kind));
      if (fatal) {
        throw new Error(
          `${fatal.message} on ${fatal.screen} during step ${fatal.stepIndex} (${fatal.action})`
        );
      }
      steps.push({ action: step.action, ok: true, detail: step.testID });
    }
    return {
      name: testCase.name,
      platform,
      ok: true,
      steps,
      issues: issues.length > 0 ? issues : undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failedStep = testCase.steps[steps.length];
    const stepIndex = steps.length + 1;
    steps.push({
      action: failedStep?.action ?? 'launch',
      ok: false,
      detail: message,
    });
    if (
      !issues.some(
        (issue) => issue.stepIndex === stepIndex && fatalIssue(issue.kind)
      )
    ) {
      const captured = await captureFailureIssue({
        platform,
        testCase,
        step: failedStep,
        stepIndex,
        screen,
        message,
        iosDriver,
        config,
        issueCount: issues.length,
      });
      screen = captured.screen;
      issues.push(captured.issue);
    }
    return {
      name: testCase.name,
      platform,
      ok: false,
      steps,
      error: message,
      issues: issues.length > 0 ? issues : undefined,
    };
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
  if (needsLiveOtp(step)) {
    await ensureLiveOtp(config, vars);
    resolvedVars.MOBITRIX_OTP = vars.MOBITRIX_OTP ?? '';
    resolvedVars.OTP = vars.OTP ?? vars.MOBITRIX_OTP ?? '';
  }
  const testID = step.testID
    ? interpolate(step.testID, resolvedVars)
    : undefined;
  const text =
    step.text != null ? interpolate(step.text, resolvedVars) : undefined;
  const timeoutMs = step.timeoutMs ?? 12000;

  if (step.action === 'request') {
    await runApiStep(
      {
        ...step,
        url: step.url ? interpolate(step.url, resolvedVars) : undefined,
        body: step.body ? interpolate(step.body, resolvedVars) : undefined,
        text: step.text ? interpolate(step.text, resolvedVars) : undefined,
      },
      vars
    );
    return;
  }

  if (platform === 'ios') {
    if (!iosDriver) {
      throw new Error('iOS driver is not running');
    }
    await iosDriver.command({
      action: step.action,
      testID,
      text:
        step.action === 'openUrl'
          ? interpolate(step.url ?? '', resolvedVars)
          : text,
      direction: step.direction ?? 'down',
      timeoutMs,
      ms: step.ms ?? 500,
      name: step.name,
    });
    if (
      (step.action === 'launch' || step.action === 'relaunch') &&
      config?.permissions !== false
    ) {
      await iosDriver.command({ action: 'allowPermission' });
    }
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
      if (config?.permissions !== false) {
        await allowAndroidPermission();
      }
      return;
    case 'openUrl':
      await openAndroidUrl(step.url ? interpolate(step.url, resolvedVars) : '');
      return;
    case 'tapText':
      await tapAndroidText(text ?? '');
      return;
    case 'allowPermission':
      await allowAndroidPermission();
      return;
    case 'dismissAlert':
      await dismissAndroidAlert();
      return;
    case 'dismissBiometric':
      await dismissAndroidBiometric();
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
      if (config?.outputDir) {
        const filePath = path.join(
          config.outputDir,
          'issues',
          `${step.name ?? 'screenshot'}-${Date.now()}.png`
        );
        await capturePlatformScreenshot(platform, filePath, iosDriver);
      }
      return;
    default:
      throw new Error(`Unsupported action ${step.action}`);
  }
}

type InspectInput = {
  platform: PlatformName;
  testCase: TestCase;
  step: TestStep;
  stepIndex: number;
  screen: string;
  iosDriver?: IosDriver;
  config?: MobitrixConfig;
  issueCount: number;
};

async function inspectStep(
  input: InspectInput
): Promise<{ screen: string; issues: RuntimeIssue[] }> {
  if (input.step.action === 'request') {
    return { screen: input.screen, issues: [] };
  }

  const snapshot = await takeSnapshot(input);
  const screen = screenFromNodes(snapshot.nodes, input.screen);
  const issues: RuntimeIssue[] = [];
  const labels = visibleLabels(snapshot.nodes, snapshot.texts);
  const overlay = detectOverlayIssue(labels);
  const androidOverlay =
    input.platform === 'android' ? consumeAndroidOverlay() : undefined;

  if (!snapshot.running) {
    issues.push(
      await recordIssue(input, {
        kind: 'crash',
        screen,
        message: 'The app crashed or closed during this step.',
        evidence: snapshot.evidence,
        nodes: snapshot.nodes,
      })
    );
    return { screen, issues };
  }

  if (overlay || androidOverlay) {
    const hit = overlay ?? {
      kind: androidOverlay?.startsWith('anr')
        ? 'anr'
        : androidOverlay?.startsWith('crash')
          ? 'crash'
          : androidOverlay?.startsWith('redbox')
            ? 'redbox'
            : 'glitch',
      message: androidOverlay ?? 'A runtime issue appeared on screen.',
    };
    issues.push(
      await recordIssue(input, {
        kind: hit.kind,
        screen,
        message: hit.message,
        evidence: [
          androidOverlay,
          snapshot.evidence,
          labels.slice(0, 12).join(' | '),
        ]
          .filter(Boolean)
          .join('\n'),
        nodes: snapshot.nodes,
      })
    );
  }

  if (
    isBlankScreen(snapshot.nodes) &&
    ['launch', 'relaunch', 'tap', 'waitFor', 'back', 'openUrl'].includes(
      input.step.action
    )
  ) {
    await sleep(700);
    const again = await takeSnapshot(input);
    if (again.running && isBlankScreen(again.nodes)) {
      issues.push(
        await recordIssue(input, {
          kind: 'blank',
          screen,
          message: 'The screen went blank after this step.',
          evidence: again.evidence,
          nodes: again.nodes,
        })
      );
    }
  }

  if (input.step.action === 'scroll' || input.step.action === 'swipe') {
    const samples = [snapshot.nodes];
    for (let index = 0; index < 3; index += 1) {
      await sleep(140);
      const sample = await takeSnapshot(input);
      samples.push(sample.nodes);
    }
    const flicker = detectFlicker(samples);
    if (flicker) {
      issues.push(
        await recordIssue(input, {
          kind: 'flicker',
          screen,
          message: flicker,
          evidence: samples
            .map(
              (nodes, index) =>
                `sample ${index + 1}: ${screenFromNodes(nodes, screen)}`
            )
            .join('; '),
          nodes: snapshot.nodes,
        })
      );
    }
  }

  for (const issue of issues) {
    warn(
      `${issue.platform}: ${issue.kind} on ${issue.screen} during "${input.testCase.name}" step ${issue.stepIndex}`
    );
  }
  return { screen, issues };
}

async function captureFailureIssue(input: {
  platform: PlatformName;
  testCase: TestCase;
  step?: TestStep;
  stepIndex: number;
  screen: string;
  message: string;
  iosDriver?: IosDriver;
  config?: MobitrixConfig;
  issueCount: number;
}): Promise<{ screen: string; issue: RuntimeIssue }> {
  const inspectInput: InspectInput = {
    platform: input.platform,
    testCase: input.testCase,
    step: input.step ?? { action: 'launch' },
    stepIndex: input.stepIndex,
    screen: input.screen,
    iosDriver: input.iosDriver,
    config: input.config,
    issueCount: input.issueCount,
  };
  let snapshot: Awaited<ReturnType<typeof takeSnapshot>> | undefined;
  try {
    snapshot = await takeSnapshot(inspectInput);
  } catch {
    snapshot = undefined;
  }
  const screen = snapshot
    ? screenFromNodes(snapshot.nodes, input.screen)
    : input.screen;
  const overlay = snapshot
    ? detectOverlayIssue(visibleLabels(snapshot.nodes, snapshot.texts))
    : undefined;
  const kind = !snapshot?.running ? 'crash' : (overlay?.kind ?? 'step-failure');
  const issue = await recordIssue(inspectInput, {
    kind,
    screen,
    message:
      overlay?.message ??
      (!snapshot?.running
        ? 'The app crashed or closed during this step.'
        : input.message),
    evidence: [input.message, snapshot?.evidence].filter(Boolean).join('\n'),
    nodes: snapshot?.nodes ?? [],
  });
  warn(
    `${issue.platform}: ${issue.kind} on ${issue.screen} during "${input.testCase.name}" step ${issue.stepIndex}`
  );
  return { screen, issue };
}

async function takeSnapshot(input: InspectInput): Promise<{
  running: boolean;
  nodes: UiNode[];
  texts: string[];
  evidence?: string;
}> {
  if (input.platform === 'ios') {
    if (!input.iosDriver) {
      return {
        running: false,
        nodes: [],
        texts: [],
        evidence: 'iOS driver missing',
      };
    }
    try {
      const inspected = await input.iosDriver.inspect();
      return {
        running: inspected.running,
        nodes: inspected.nodes,
        texts: inspected.texts,
      };
    } catch (error) {
      return {
        running: false,
        nodes: [],
        texts: [],
        evidence: error instanceof Error ? error.message : String(error),
      };
    }
  }

  const packageName = input.config?.android.packageName ?? '';
  const running = packageName ? await androidAppRunning(packageName) : true;
  const nodes = await inspectAndroidNodes();
  const evidence = packageName ? await androidIssueLog(packageName) : '';
  return {
    running,
    nodes,
    texts: visibleLabels(nodes),
    evidence: evidence || undefined,
  };
}

async function recordIssue(
  input: InspectInput,
  details: {
    kind: RuntimeIssue['kind'];
    screen: string;
    message: string;
    evidence?: string;
    nodes: UiNode[];
  }
): Promise<RuntimeIssue> {
  const screenshot = issueScreenshotName(
    {
      platform: input.platform,
      kind: details.kind,
      screen: details.screen,
      stepIndex: input.stepIndex,
    },
    input.issueCount + 1
  );
  const outputDir = input.config?.outputDir;
  if (outputDir) {
    try {
      await capturePlatformScreenshot(
        input.platform,
        path.join(outputDir, screenshot),
        input.iosDriver
      );
    } catch {
      // Keep the issue record even if the screenshot fails.
    }
  }
  return makeIssue({
    kind: details.kind,
    platform: input.platform,
    caseName: input.testCase.name,
    stepIndex: input.stepIndex,
    action: input.step.action,
    testID: input.step.testID,
    screen: details.screen,
    message: details.message,
    evidence: details.evidence,
    screenshot: outputDir ? screenshot : undefined,
    visibleIds: details.nodes
      .map((node) => node.testID)
      .filter(Boolean)
      .slice(0, 12),
  });
}

async function capturePlatformScreenshot(
  platform: PlatformName,
  filePath: string,
  iosDriver?: IosDriver
): Promise<void> {
  if (platform === 'ios') {
    if (!iosDriver) {
      throw new Error('iOS driver is not running');
    }
    await iosDriver.screenshot(filePath);
    return;
  }
  await captureAndroidScreenshot(filePath);
}

function needsLiveOtp(step: TestStep): boolean {
  return (
    step.action === 'type' &&
    Boolean(step.text && /\$\{(?:MOBITRIX_)?OTP\}/.test(step.text))
  );
}

async function ensureLiveOtp(
  config: MobitrixConfig | undefined,
  vars: Record<string, string>
): Promise<void> {
  if (config?.api?.baseUrl && config.api.otp?.path) {
    await fetchLiveOtp(config, vars);
    return;
  }
  if (canPrompt()) {
    const otp = await ask('Enter the OTP that just arrived');
    if (otp) {
      vars.MOBITRIX_OTP = otp;
      vars.OTP = otp;
      return;
    }
  }
  throw new Error(
    'OTP is dynamic. Add api.baseUrl and api.otp.path in mobitrix.config.json so Mobitrix can fetch the current code, or run in a terminal and enter the OTP that just arrived.'
  );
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
