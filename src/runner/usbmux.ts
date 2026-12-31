import net from 'node:net';
import { Buffer } from 'node:buffer';

const USBMUX_PATH = '/var/run/usbmuxd';

export type UsbMuxDevice = {
  deviceId: number;
  serial: string;
};

export function encodeUsbMuxPacket(xml: string, tag: number): Buffer {
  const payload = Buffer.from(xml, 'utf8');
  const header = Buffer.alloc(16);
  header.writeUInt32LE(16 + payload.length, 0);
  header.writeUInt32LE(1, 4);
  header.writeUInt32LE(8, 8);
  header.writeUInt32LE(tag, 12);
  return Buffer.concat([header, payload]);
}

export function parseUsbMuxDevices(xml: string): UsbMuxDevice[] {
  const devices: UsbMuxDevice[] = [];
  const blocks = xml.split('<key>DeviceID</key>').slice(1);
  for (const block of blocks) {
    const idMatch = block.match(/<integer>(\d+)<\/integer>/);
    const serialMatch = block.match(
      /<key>SerialNumber<\/key>\s*<string>([^<]+)<\/string>/
    );
    if (!idMatch?.[1] || !serialMatch?.[1]) {
      continue;
    }
    devices.push({
      deviceId: Number(idMatch[1]),
      serial: serialMatch[1],
    });
  }
  return devices;
}

export function serialsMatch(left: string, right: string): boolean {
  return normalizeSerial(left) === normalizeSerial(right);
}

export function htonsPort(port: number): number {
  return (port % 256) * 256 + Math.floor(port / 256);
}

export class UsbMuxForwarder {
  private server: net.Server | undefined;

  async start(udid: string, port: number): Promise<void> {
    const device = await findUsbMuxDevice(udid);
    if (!device) {
      throw new Error(
        `iPhone ${udid} is not reachable over USB. Connect the phone with a cable, unlock it, and tap Trust.`
      );
    }

    await this.stop();
    this.server = net.createServer((client) => {
      connectUsbMux(device.deviceId, port)
        .then((deviceSocket) => {
          client.pipe(deviceSocket);
          deviceSocket.pipe(client);
          const close = () => {
            client.destroy();
            deviceSocket.destroy();
          };
          client.on('error', close);
          deviceSocket.on('error', close);
          client.on('close', close);
          deviceSocket.on('close', close);
        })
        .catch(() => {
          client.destroy();
        });
    });

    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject);
      this.server?.listen(port, '127.0.0.1', () => resolve());
    });
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = undefined;
    if (!server) {
      return;
    }
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
}

async function findUsbMuxDevice(
  udid: string
): Promise<UsbMuxDevice | undefined> {
  const devices = await listUsbMuxDevices();
  return devices.find((device) => serialsMatch(device.serial, udid));
}

async function listUsbMuxDevices(): Promise<UsbMuxDevice[]> {
  const xml = await usbMuxRequest(listDevicesPlist(), 1);
  return parseUsbMuxDevices(xml);
}

async function connectUsbMux(
  deviceId: number,
  port: number
): Promise<net.Socket> {
  const socket = net.connect({ path: USBMUX_PATH });
  await waitForConnect(socket);
  socket.write(encodeUsbMuxPacket(connectPlist(deviceId, port), 2));
  const xml = await readUsbMuxXml(socket);
  if (!/<key>Number<\/key>\s*<integer>0<\/integer>/.test(xml)) {
    socket.destroy();
    throw new Error(`USB tunnel to device port ${port} failed`);
  }
  return socket;
}

async function usbMuxRequest(xml: string, tag: number): Promise<string> {
  const socket = net.connect({ path: USBMUX_PATH });
  try {
    await waitForConnect(socket);
    socket.write(encodeUsbMuxPacket(xml, tag));
    return await readUsbMuxXml(socket);
  } finally {
    socket.end();
  }
}

function waitForConnect(socket: net.Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('error', reject);
  });
}

function readUsbMuxXml(socket: net.Socket): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0);
    const onData = (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length < 16) {
        return;
      }
      const length = buffer.readUInt32LE(0);
      if (buffer.length < length) {
        return;
      }
      cleanup();
      resolve(buffer.subarray(16, length).toString('utf8'));
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const onClose = () => {
      cleanup();
      reject(new Error('USB mux connection closed'));
    };
    const cleanup = () => {
      socket.off('data', onData);
      socket.off('error', onError);
      socket.off('close', onClose);
    };
    socket.on('data', onData);
    socket.on('error', onError);
    socket.on('close', onClose);
  });
}

function listDevicesPlist(): string {
  return wrapPlist(`
    <key>MessageType</key>
    <string>ListDevices</string>
    <key>ClientVersionString</key>
    <string>mobitrix</string>
    <key>ProgName</key>
    <string>mobitrix</string>
    <key>kLibUSBMuxVersion</key>
    <integer>3</integer>
  `);
}

function connectPlist(deviceId: number, port: number): string {
  return wrapPlist(`
    <key>MessageType</key>
    <string>Connect</string>
    <key>ClientVersionString</key>
    <string>mobitrix</string>
    <key>ProgName</key>
    <string>mobitrix</string>
    <key>DeviceID</key>
    <integer>${deviceId}</integer>
    <key>PortNumber</key>
    <integer>${htonsPort(port)}</integer>
  `);
}

function wrapPlist(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${body}
</dict>
</plist>
`;
}

function normalizeSerial(value: string): string {
  return value.replace(/-/g, '').toLowerCase();
}
