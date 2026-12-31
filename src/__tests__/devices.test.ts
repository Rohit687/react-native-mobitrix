import {
  isEmulatorSerial,
  parseAdbDevices,
  pickAndroidDevice,
} from '../runner/android';
import { parseXcdeviceList } from '../runner/ios';
import {
  encodeUsbMuxPacket,
  htonsPort,
  parseUsbMuxDevices,
  serialsMatch,
} from '../runner/usbmux';

test('classifies Android emulators and physical devices', () => {
  const devices = parseAdbDevices(`List of devices attached
emulator-5554          device
R58M123ABC             device
`);
  expect(devices).toEqual([
    { serial: 'emulator-5554', kind: 'emulator' },
    { serial: 'R58M123ABC', kind: 'device' },
  ]);
  expect(isEmulatorSerial('emulator-5554')).toBe(true);
  expect(pickAndroidDevice(devices, undefined, 'auto')?.serial).toBe(
    'R58M123ABC'
  );
  expect(pickAndroidDevice(devices, undefined, 'device')?.serial).toBe(
    'R58M123ABC'
  );
  expect(pickAndroidDevice(devices, undefined, 'emulator')?.serial).toBe(
    'emulator-5554'
  );
});

test('reads available physical iPhones from xcdevice output', () => {
  const devices = parseXcdeviceList(
    JSON.stringify([
      {
        simulator: true,
        available: true,
        platform: 'com.apple.platform.iphonesimulator',
        identifier: 'SIM-1',
        name: 'iPhone 17 Pro',
      },
      {
        simulator: false,
        available: false,
        platform: 'com.apple.platform.iphoneos',
        identifier: '00008150-OFFLINE',
        name: 'Offline iPhone',
      },
      {
        simulator: false,
        available: true,
        platform: 'com.apple.platform.iphoneos',
        identifier: '00008150-000855A20184C01C',
        name: "Rohit's iPhone",
      },
    ])
  );
  expect(devices).toEqual([
    {
      name: "Rohit's iPhone",
      udid: '00008150-000855A20184C01C',
      state: 'Connected',
      kind: 'device',
    },
  ]);
});

test('encodes usbmux packets and matches device serials', () => {
  const packet = encodeUsbMuxPacket('<plist></plist>', 7);
  expect(packet.readUInt32LE(0)).toBe(16 + '<plist></plist>'.length);
  expect(packet.readUInt32LE(8)).toBe(8);
  expect(packet.readUInt32LE(12)).toBe(7);
  expect(htonsPort(22087)).toBe(0x4756);
  expect(
    serialsMatch('00008150-000855A20184C01C', '00008150000855A20184C01C')
  ).toBe(true);
  expect(
    parseUsbMuxDevices(`
      <key>DeviceID</key>
      <integer>3</integer>
      <key>Properties</key>
      <dict>
        <key>SerialNumber</key>
        <string>00008150-000855A20184C01C</string>
      </dict>
    `)
  ).toEqual([{ deviceId: 3, serial: '00008150-000855A20184C01C' }]);
});
