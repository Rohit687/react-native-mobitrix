import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunTarget, UiNode } from '../types';
import { writeBinary } from '../fsutil';
import { runCommand, runOrThrow, sleep, waitFor } from './exec';
import { UsbMuxForwarder } from './usbmux';

const DRIVER_PORT = 22087;

export type IosDevice = {
  name: string;
  udid: string;
  state: string;
  kind: 'simulator' | 'device';
};

export type IosTarget = IosDevice;

export async function listIosSimulators(): Promise<IosDevice[]> {
  const { stdout } = await runOrThrow('xcrun', [
    'simctl',
    'list',
    'devices',
    'available',
    '-j',
  ]).then((text) => ({ stdout: text }));
  const parsed = JSON.parse(stdout) as {
    devices: Record<
      string,
      Array<{
        name: string;
        udid: string;
        state: string;
        isAvailable?: boolean;
      }>
    >;
  };
  return Object.values(parsed.devices)
    .flat()
    .filter((device) => device.isAvailable !== false)
    .map((device) => ({
      name: device.name,
      udid: device.udid,
      state: device.state,
      kind: 'simulator' as const,
    }));
}

export function parseXcdeviceList(stdout: string): IosDevice[] {
  const parsed = JSON.parse(stdout) as Array<{
    simulator?: boolean;
    available?: boolean;
    platform?: string;
    identifier?: string;
    name?: string;
  }>;
  return parsed
    .filter(
      (device) =>
        device.simulator !== true &&
        device.available === true &&
        device.platform === 'com.apple.platform.iphoneos' &&
        Boolean(device.identifier)
    )
    .map((device) => ({
      name: device.name ?? device.identifier ?? 'iPhone',
      udid: device.identifier ?? '',
      state: 'Connected',
      kind: 'device' as const,
    }));
}

export async function listIosPhysicalDevices(): Promise<IosDevice[]> {
  const result = await runCommand('xcrun', ['xcdevice', 'list']);
  if (result.code !== 0 || !result.stdout.trim()) {
    return [];
  }
  try {
    return parseXcdeviceList(result.stdout);
  } catch {
    return [];
  }
}

export async function ensureIosSimulator(
  preferredName?: string
): Promise<string> {
  const target = await ensureIosTarget({
    simulator: preferredName,
    target: 'simulator',
  });
  return target.udid;
}

export async function ensureIosTarget(options: {
  simulator?: string;
  udid?: string;
  deviceName?: string;
  target?: RunTarget;
}): Promise<IosTarget> {
  const target = options.target ?? 'auto';
  const physical = await listIosPhysicalDevices();
  const simulators = await listIosSimulators();

  if (options.udid) {
    const match =
      physical.find((device) => device.udid === options.udid) ??
      simulators.find((device) => device.udid === options.udid);
    if (!match) {
      throw new Error(`iOS device ${options.udid} is not available.`);
    }
    if (match.kind === 'simulator') {
      return bootSimulator(match);
    }
    return match;
  }

  if (options.deviceName) {
    const named = physical.find(
      (device) =>
        device.name === options.deviceName || device.udid === options.deviceName
    );
    if (!named) {
      throw new Error(
        `iOS device "${options.deviceName}" is not connected. Unlock it, trust this Mac, and reconnect the cable.`
      );
    }
    return named;
  }

  if (target === 'device' || target === 'auto') {
    const phone =
      physical.find((device) => device.name.toLowerCase().includes('iphone')) ??
      physical[0];
    if (phone) {
      return phone;
    }
    if (target === 'device') {
      throw new Error(
        'No physical iPhone is available. Unlock the phone, enable Developer Mode, trust this Mac, and connect it with a cable.'
      );
    }
  }

  const booted = simulators.find((device) => device.state === 'Booted');
  if (booted) {
    return booted;
  }
  const preferred =
    simulators.find(
      (device) => options.simulator && device.name === options.simulator
    ) ??
    simulators.find((device) => device.name.includes('iPhone')) ??
    simulators[0];
  if (!preferred) {
    throw new Error('No available iOS simulator was found.');
  }
  return bootSimulator(preferred);
}

async function bootSimulator(device: IosDevice): Promise<IosDevice> {
  if (device.state === 'Booted') {
    return device;
  }
  await runCommand('xcrun', ['simctl', 'boot', device.udid]);
  await runCommand('open', ['-a', 'Simulator']);
  await waitFor(async () => {
    const current = await listIosSimulators();
    return current.some(
      (item) => item.udid === device.udid && item.state === 'Booted'
    );
  }, 120000);
  return { ...device, state: 'Booted' };
}

export async function launchIosApp(
  udid: string,
  bundleId: string,
  kind: 'simulator' | 'device' = 'simulator'
): Promise<void> {
  if (kind === 'device') {
    const metroHost = lanIPv4();
    await runOrThrow(
      'xcrun',
      [
        'devicectl',
        'device',
        'process',
        'launch',
        '--device',
        udid,
        '--terminate-existing',
        bundleId,
      ],
      metroHost
        ? { env: { DEVICECTL_CHILD_RCT_METRO_HOST: metroHost } }
        : undefined
    );
    await sleep(1500);
    return;
  }
  await runCommand('xcrun', ['simctl', 'terminate', udid, bundleId]);
  await runOrThrow('xcrun', ['simctl', 'launch', udid, bundleId]);
  await sleep(1500);
}

export async function detectDevelopmentTeam(
  appDir: string,
  configured?: string
): Promise<string | undefined> {
  if (configured) {
    return configured;
  }
  if (process.env.MOBITRIX_DEVELOPMENT_TEAM) {
    return process.env.MOBITRIX_DEVELOPMENT_TEAM;
  }
  if (process.env.DEVELOPMENT_TEAM) {
    return process.env.DEVELOPMENT_TEAM;
  }
  const fromProject = findTeamInApp(appDir);
  if (fromProject) {
    return fromProject;
  }
  return findTeamInXcode();
}

export function lanIPv4(): string | undefined {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return undefined;
}

export class IosDriver {
  private process: ChildProcess | undefined;
  private tunnel: UsbMuxForwarder | undefined;

  constructor(
    private readonly udid: string,
    private readonly bundleId: string,
    private readonly packageRoot: string,
    private readonly kind: 'simulator' | 'device' = 'simulator',
    private readonly developmentTeam?: string
  ) {}

  async start(): Promise<void> {
    if (this.kind === 'device') {
      this.tunnel = new UsbMuxForwarder();
      await this.tunnel.start(this.udid, DRIVER_PORT);
    }

    try {
      const existing = await this.request({ action: 'ping' });
      if (existing.ok === true) {
        return;
      }
    } catch {
      // Start a new driver below.
    }

    const project = path.join(
      this.packageRoot,
      'native/ios-driver/MobitrixDriver.xcodeproj'
    );
    const logPath = path.join(this.packageRoot, 'mobitrix-ios-driver.log');
    const logFd = fs.openSync(logPath, 'w');
    const destination =
      this.kind === 'device'
        ? `platform=iOS,id=${this.udid}`
        : `platform=iOS Simulator,id=${this.udid}`;
    const args = [
      'test',
      '-project',
      project,
      '-scheme',
      'MobitrixDriver',
      '-destination',
      destination,
      '-only-testing:MobitrixDriverUITests/MobitrixDriverUITests/testServe',
      `TEST_RUNNER_MOBITRIX_BUNDLE_ID=${this.bundleId}`,
      `TEST_RUNNER_MOBITRIX_PORT=${DRIVER_PORT}`,
    ];
    if (this.kind === 'device') {
      if (!this.developmentTeam) {
        throw new Error(
          'iOS device runs need a development team. Set ios.developmentTeam in mobitrix.config.json or MOBITRIX_DEVELOPMENT_TEAM.'
        );
      }
      args.push(
        '-allowProvisioningUpdates',
        `DEVELOPMENT_TEAM=${this.developmentTeam}`,
        'CODE_SIGN_STYLE=Automatic'
      );
    }
    this.process = spawn('xcodebuild', args, {
      stdio: ['ignore', logFd, logFd],
    });

    await waitFor(
      async () => {
        try {
          const response = await this.request({ action: 'ping' });
          return response.ok === true;
        } catch {
          return false;
        }
      },
      10 * 60 * 1000,
      1000
    );
  }

  async stop(): Promise<void> {
    try {
      await this.request({ action: 'stop' });
    } catch {
      // Driver may already be gone.
    }
    this.process?.kill('SIGTERM');
    await this.tunnel?.stop();
  }

  async command(
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const response = await this.request(payload);
    if (response.ok !== true) {
      throw new Error(String(response.error ?? 'iOS driver command failed'));
    }
    return response;
  }

  async inspect(): Promise<{
    running: boolean;
    nodes: UiNode[];
    texts: string[];
  }> {
    const response = await this.command({ action: 'inspect' });
    const nodes = Array.isArray(response.nodes)
      ? response.nodes.flatMap((item) => {
          if (!item || typeof item !== 'object') {
            return [];
          }
          const node = item as Record<string, unknown>;
          return [
            {
              testID: String(node.testID ?? ''),
              text: String(node.text ?? ''),
              x: Number(node.x ?? 0),
              y: Number(node.y ?? 0),
              width: Number(node.width ?? 0),
              height: Number(node.height ?? 0),
            },
          ];
        })
      : [];
    const texts = Array.isArray(response.texts)
      ? response.texts.map((item) => String(item))
      : [];
    return {
      running: response.running !== false,
      nodes,
      texts,
    };
  }

  async screenshot(filePath: string): Promise<void> {
    const response = await this.command({ action: 'screenshot' });
    const png = typeof response.png === 'string' ? response.png : '';
    if (!png) {
      throw new Error('iOS screenshot was empty');
    }
    writeBinary(filePath, Buffer.from(png, 'base64'));
  }

  private request(
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const body = JSON.stringify(payload);
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: DRIVER_PORT,
          path: '/command',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => {
            data += String(chunk);
          });
          res.on('end', () => {
            try {
              resolve(JSON.parse(data) as Record<string, unknown>);
            } catch (error) {
              reject(error);
            }
          });
        }
      );
      req.on('error', reject);
      req.write(body);
      req.end();
    });
  }
}

export function packageRootFromModule(metaUrl: string): string {
  let dir = path.dirname(fileURLToPath(metaUrl));
  while (dir !== path.dirname(dir)) {
    if (
      fs.existsSync(
        path.join(dir, 'native/ios-driver/MobitrixDriver.xcodeproj')
      )
    ) {
      return dir;
    }
    dir = path.dirname(dir);
  }
  throw new Error('Unable to locate the Mobitrix iOS driver project.');
}

function findTeamInApp(appDir: string): string | undefined {
  const iosDir = path.join(appDir, 'ios');
  if (!fs.existsSync(iosDir)) {
    return undefined;
  }
  const projects = fs
    .readdirSync(iosDir)
    .filter((name) => name.endsWith('.xcodeproj'));
  for (const project of projects) {
    const pbxproj = path.join(iosDir, project, 'project.pbxproj');
    if (!fs.existsSync(pbxproj)) {
      continue;
    }
    const match = fs
      .readFileSync(pbxproj, 'utf8')
      .match(/DEVELOPMENT_TEAM = ([A-Z0-9]+);/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return undefined;
}

async function findTeamInXcode(): Promise<string | undefined> {
  const plistPath = path.join(
    os.homedir(),
    'Library/Preferences/com.apple.dt.Xcode.plist'
  );
  if (!fs.existsSync(plistPath)) {
    return undefined;
  }
  const result = await runCommand('plutil', [
    '-convert',
    'xml1',
    '-o',
    '-',
    plistPath,
  ]);
  if (result.code !== 0) {
    return undefined;
  }
  const selected = result.stdout.match(
    /<key>IDEProvisioningTeamManagerLastSelectedTeamID<\/key>\s*<string>([A-Z0-9]+)<\/string>/
  );
  if (selected?.[1]) {
    return selected[1];
  }
  const paid = [
    ...result.stdout.matchAll(
      /<key>isFreeProvisioningTeam<\/key>\s*<(true|false)\/>[\s\S]{0,120}?<key>teamID<\/key>\s*<string>([A-Z0-9]+)<\/string>/g
    ),
  ];
  const paidTeam = paid.find((match) => match[1] === 'false')?.[2];
  const any = result.stdout.match(
    /<key>teamID<\/key>\s*<string>([A-Z0-9]+)<\/string>/
  );
  return paidTeam ?? any?.[1];
}
