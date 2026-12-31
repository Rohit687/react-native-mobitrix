import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand, runOrThrow, sleep, waitFor } from './exec';

const DRIVER_PORT = 22087;

export async function listIosSimulators(): Promise<
  Array<{ name: string; udid: string; state: string }>
> {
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
    }));
}

export async function ensureIosSimulator(
  preferredName?: string
): Promise<string> {
  const devices = await listIosSimulators();
  const booted = devices.find((device) => device.state === 'Booted');
  if (booted) {
    return booted.udid;
  }
  const preferred =
    devices.find((device) => preferredName && device.name === preferredName) ??
    devices.find((device) => device.name.includes('iPhone')) ??
    devices[0];
  if (!preferred) {
    throw new Error('No available iOS simulator was found.');
  }
  await runCommand('xcrun', ['simctl', 'boot', preferred.udid]);
  await runCommand('open', ['-a', 'Simulator']);
  await waitFor(async () => {
    const current = await listIosSimulators();
    return current.some(
      (device) => device.udid === preferred.udid && device.state === 'Booted'
    );
  }, 120000);
  return preferred.udid;
}

export async function launchIosApp(
  udid: string,
  bundleId: string
): Promise<void> {
  await runCommand('xcrun', ['simctl', 'terminate', udid, bundleId]);
  await runOrThrow('xcrun', ['simctl', 'launch', udid, bundleId]);
  await sleep(1500);
}

export class IosDriver {
  private process: ChildProcess | undefined;

  constructor(
    private readonly udid: string,
    private readonly bundleId: string,
    private readonly packageRoot: string
  ) {}

  async start(): Promise<void> {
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
    this.process = spawn(
      'xcodebuild',
      [
        'test',
        '-project',
        project,
        '-scheme',
        'MobitrixDriver',
        '-destination',
        `platform=iOS Simulator,id=${this.udid}`,
        '-only-testing:MobitrixDriverUITests/MobitrixDriverUITests/testServe',
        `TEST_RUNNER_MOBITRIX_BUNDLE_ID=${this.bundleId}`,
        `TEST_RUNNER_MOBITRIX_PORT=${DRIVER_PORT}`,
      ],
      {
        stdio: ['ignore', logFd, logFd],
      }
    );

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
