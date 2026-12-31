import { spawn } from 'node:child_process';
import { runCommand, runOrThrow, sleep } from './exec';
import type { UiNode } from '../types';

const ADB = process.env.ADB ?? 'adb';

export async function androidDevices(): Promise<string[]> {
  const { stdout } = await runCommand(ADB, ['devices']);
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.endsWith('\tdevice') || line.endsWith(' device'))
    .map((line) => line.split(/\s+/)[0] ?? '')
    .filter(Boolean);
}

export async function ensureAndroidDevice(avd?: string): Promise<string> {
  const existing = await androidDevices();
  if (existing[0]) {
    return existing[0];
  }

  const emulatorBin =
    process.env.ANDROID_HOME != null
      ? `${process.env.ANDROID_HOME}/emulator/emulator`
      : 'emulator';
  const listed = await runCommand(emulatorBin, ['-list-avds']);
  const avds = listed.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const chosen = avd && avds.includes(avd) ? avd : avds[0];
  if (!chosen) {
    throw new Error('No Android emulator or device is available.');
  }

  spawnDetached(emulatorBin, [
    '-avd',
    chosen,
    '-netdelay',
    'none',
    '-netspeed',
    'full',
  ]);
  await waitForAndroidBoot();
  const devices = await androidDevices();
  if (!devices[0]) {
    throw new Error('Android emulator started but no device became ready.');
  }
  return devices[0];
}

export async function launchAndroidApp(
  packageName: string,
  activity: string
): Promise<void> {
  const component = activity.startsWith('.')
    ? `${packageName}/${packageName}${activity}`
    : activity.includes('/')
      ? activity
      : `${packageName}/${activity}`;
  await runOrThrow(ADB, ['shell', 'am', 'force-stop', packageName]);
  await runOrThrow(ADB, [
    'shell',
    'am',
    'start',
    '-n',
    component,
    '-a',
    'android.intent.action.MAIN',
    '-c',
    'android.intent.category.LAUNCHER',
  ]);
  await sleep(1500);
}

export async function dumpAndroidTree(): Promise<UiNode[]> {
  let xml = await dumpAndroidXml();
  if (xml.includes("isn't responding") || xml.includes('aerr_wait')) {
    await runCommand(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
    await sleep(400);
    await runCommand(ADB, ['shell', 'input', 'tap', '540', '1400']);
    await sleep(600);
    xml = await dumpAndroidXml();
  }
  return parseUiAutomator(xml);
}

async function dumpAndroidXml(): Promise<string> {
  await runCommand(ADB, [
    'shell',
    'uiautomator',
    'dump',
    '/sdcard/mobitrix.xml',
  ]);
  const { stdout } = await runCommand(ADB, [
    'shell',
    'cat',
    '/sdcard/mobitrix.xml',
  ]);
  return stdout;
}

export async function tapAndroid(testID: string): Promise<void> {
  const node = await waitForAndroidNode(testID, 12000);
  const x = Math.round(node.x + node.width / 2);
  const y = Math.round(node.y + node.height / 2);
  await runOrThrow(ADB, ['shell', 'input', 'tap', String(x), String(y)]);
  await sleep(250);
}

export async function typeAndroid(testID: string, text: string): Promise<void> {
  await tapAndroid(testID);
  await clearAndroid(testID);
  await runOrThrow(ADB, ['shell', 'input', 'text', escapeAndroidText(text)]);
  await sleep(200);
}

export async function clearAndroid(testID: string): Promise<void> {
  await tapAndroid(testID);
  await runOrThrow(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_MOVE_END']);
  for (let i = 0; i < 40; i += 1) {
    await runCommand(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_DEL']);
  }
}

export async function scrollAndroid(
  direction: 'up' | 'down' | 'left' | 'right'
): Promise<void> {
  const size = await screenSize();
  const cx = Math.round(size.width / 2);
  const cy = Math.round(size.height / 2);
  const deltaY = Math.round(size.height * 0.35);
  const deltaX = Math.round(size.width * 0.35);
  const map = {
    down: [cx, cy + deltaY, cx, cy - deltaY],
    up: [cx, cy - deltaY, cx, cy + deltaY],
    left: [cx + deltaX, cy, cx - deltaX, cy],
    right: [cx - deltaX, cy, cx + deltaX, cy],
  } as const;
  const [x1, y1, x2, y2] = map[direction];
  await runOrThrow(ADB, [
    'shell',
    'input',
    'swipe',
    String(x1),
    String(y1),
    String(x2),
    String(y2),
    '350',
  ]);
  await sleep(300);
}

export async function backAndroid(): Promise<void> {
  await runOrThrow(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
}

export async function hideAndroidKeyboard(): Promise<void> {
  const { stdout } = await runCommand(ADB, [
    'shell',
    'dumpsys',
    'input_method',
  ]);
  if (stdout.includes('mInputShown=true')) {
    await runCommand(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
  }
}

export async function androidHas(testID: string): Promise<boolean> {
  const nodes = await dumpAndroidTree();
  return nodes.some((node) => node.testID === testID);
}

export async function androidText(testID: string): Promise<string> {
  const node = await waitForAndroidNode(testID, 8000);
  return node.text;
}

async function waitForAndroidNode(
  testID: string,
  timeoutMs: number
): Promise<UiNode> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const nodes = await dumpAndroidTree();
    const match = nodes.find((node) => node.testID === testID);
    if (match) {
      return match;
    }
    await sleep(400);
  }
  throw new Error(`Android: testID "${testID}" was not found`);
}

function parseUiAutomator(xml: string): UiNode[] {
  const nodes: UiNode[] = [];
  const nodeRe = /<node\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = nodeRe.exec(xml))) {
    const attrs = match[1] ?? '';
    const testID =
      attr(attrs, 'content-desc') ||
      resourceIdToTestID(attr(attrs, 'resource-id')) ||
      '';
    const bounds = attr(attrs, 'bounds');
    const parsed = parseBounds(bounds);
    if (!parsed) {
      continue;
    }
    if (!testID && !attr(attrs, 'text')) {
      continue;
    }
    nodes.push({
      testID,
      text: attr(attrs, 'text'),
      ...parsed,
    });
  }
  return nodes;
}

function attr(source: string, name: string): string {
  const match = source.match(new RegExp(`${name}="([^"]*)"`));
  return decodeXml(match?.[1] ?? '');
}

function resourceIdToTestID(resourceId: string): string {
  if (!resourceId) {
    return '';
  }
  const parts = resourceId.split('/');
  return parts[parts.length - 1] ?? '';
}

function parseBounds(
  bounds: string
): { x: number; y: number; width: number; height: number } | undefined {
  const match = bounds.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!match) {
    return undefined;
  }
  const x1 = Number(match[1]);
  const y1 = Number(match[2]);
  const x2 = Number(match[3]);
  const y2 = Number(match[4]);
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

function decodeXml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeAndroidText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/ /g, '%s')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/&/g, '\\&')
    .replace(/</g, '\\<')
    .replace(/>/g, '\\>')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\|/g, '\\|')
    .replace(/;/g, '\\;')
    .replace(/\*/g, '\\*');
}

async function screenSize(): Promise<{ width: number; height: number }> {
  const { stdout } = await runCommand(ADB, ['shell', 'wm', 'size']);
  const match = stdout.match(/(\d+)x(\d+)/);
  return {
    width: Number(match?.[1] ?? 1080),
    height: Number(match?.[2] ?? 1920),
  };
}

async function waitForAndroidBoot(): Promise<void> {
  await runOrThrow(ADB, ['wait-for-device'], { timeoutMs: 120000 });
  const start = Date.now();
  while (Date.now() - start < 180000) {
    const { stdout } = await runCommand(ADB, [
      'shell',
      'getprop',
      'sys.boot_completed',
    ]);
    if (stdout.trim() === '1') {
      await sleep(1500);
      return;
    }
    await sleep(1000);
  }
  throw new Error('Android emulator did not finish booting.');
}

function spawnDetached(command: string, args: string[]): void {
  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
