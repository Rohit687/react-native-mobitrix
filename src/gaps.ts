import path from 'node:path';
import { exists, listFiles, readText } from './fsutil';

export type GapLevel = 'supported' | 'partial' | 'missing';

export type CapabilityGap = {
  id: string;
  name: string;
  level: GapLevel;
  files: string[];
  reason: string;
  enhance: string;
};

export type GapReport = {
  appDir: string;
  filesScanned: number;
  gaps: CapabilityGap[];
};

type CapabilitySpec = {
  id: string;
  name: string;
  level: GapLevel;
  reason: string;
  enhance: string;
  packages?: string[];
  tags?: string[];
  apis?: string[];
};

const CAPABILITIES: CapabilitySpec[] = [
  {
    id: 'text-input',
    name: 'Text input',
    level: 'supported',
    reason: 'Mobitrix can type into TextInput when it has a testID.',
    enhance: 'Keep testID and accessibilityLabel on the field.',
    tags: ['TextInput'],
  },
  {
    id: 'buttons',
    name: 'Buttons and pressables',
    level: 'supported',
    reason:
      'Mobitrix can tap Button, Pressable, and Touchable controls with a testID.',
    enhance: 'Keep testID on the pressable control.',
    tags: [
      'Button',
      'Pressable',
      'TouchableOpacity',
      'TouchableHighlight',
      'TouchableWithoutFeedback',
    ],
  },
  {
    id: 'lists',
    name: 'Lists and scroll views',
    level: 'supported',
    reason: 'Mobitrix can scroll ScrollView, FlatList, and SectionList.',
    enhance: 'Add testID to the list and to important rows.',
    tags: ['ScrollView', 'FlatList', 'SectionList'],
  },
  {
    id: 'switch',
    name: 'Switch',
    level: 'partial',
    reason:
      'Mobitrix can tap a Switch, but it does not yet check on/off state.',
    enhance: 'Add a switch toggle assertion and read the current value.',
    tags: ['Switch'],
  },
  {
    id: 'modal',
    name: 'Modal',
    level: 'partial',
    reason:
      'Mobitrix can tap controls inside a Modal if they have testIDs, but it does not wait for the Modal itself.',
    enhance: 'Add a waitForModal action and close-button handling.',
    tags: ['Modal'],
  },
  {
    id: 'alert',
    name: 'Alert dialogs',
    level: 'partial',
    reason:
      'Mobitrix can dismiss common alerts, but it does not tap a named alert button yet.',
    enhance: 'Add tapAlertButton for OK, Cancel, and custom alert actions.',
    apis: ['Alert.alert', 'Alert.prompt'],
  },
  {
    id: 'permissions',
    name: 'Permission prompts',
    level: 'partial',
    reason:
      'Mobitrix accepts common Allow prompts, but it does not cover every permission type.',
    enhance:
      'Add per-permission handling for camera, location, photos, and notifications.',
    apis: ['PermissionsAndroid', 'requestPermission', 'PERMISSIONS'],
    packages: ['react-native-permissions'],
  },
  {
    id: 'webview',
    name: 'WebView',
    level: 'missing',
    reason: 'Mobitrix cannot type or tap inside WebView content yet.',
    enhance: 'Add WebView context switching and selectors for web content.',
    tags: ['WebView'],
    packages: ['react-native-webview'],
  },
  {
    id: 'picker',
    name: 'Picker / dropdown',
    level: 'missing',
    reason: 'Mobitrix cannot open a native Picker and choose an item yet.',
    enhance: 'Add a select action for Picker and dropdown libraries.',
    tags: ['Picker'],
    packages: ['@react-native-picker/picker', 'react-native-dropdown-picker'],
  },
  {
    id: 'datetime',
    name: 'Date and time picker',
    level: 'missing',
    reason: 'Mobitrix cannot set a date or time in the native picker yet.',
    enhance: 'Add a setDate action for DateTimePicker.',
    tags: ['DateTimePicker'],
    packages: ['@react-native-community/datetimepicker'],
  },
  {
    id: 'slider',
    name: 'Slider',
    level: 'missing',
    reason: 'Mobitrix cannot drag a Slider to a value yet.',
    enhance: 'Add a slide action that sets a numeric value.',
    tags: ['Slider'],
    packages: ['@react-native-community/slider'],
  },
  {
    id: 'checkbox',
    name: 'Checkbox',
    level: 'missing',
    reason: 'Mobitrix has no dedicated checkbox check or uncheck action.',
    enhance: 'Add checkbox actions and state assertions.',
    tags: ['CheckBox', 'Checkbox'],
    packages: ['@react-native-community/checkbox'],
  },
  {
    id: 'maps',
    name: 'Maps',
    level: 'missing',
    reason: 'Mobitrix cannot interact with map markers or regions yet.',
    enhance: 'Add map marker tap and region checks.',
    tags: ['MapView', 'Marker'],
    packages: ['react-native-maps'],
  },
  {
    id: 'camera',
    name: 'Camera and image picker',
    level: 'missing',
    reason: 'Mobitrix cannot complete camera or photo-library flows yet.',
    enhance: 'Add camera permission, capture, and gallery pick handling.',
    packages: [
      'react-native-image-picker',
      'react-native-image-crop-picker',
      'react-native-vision-camera',
      'react-native-camera',
    ],
    apis: ['launchCamera', 'launchImageLibrary'],
  },
  {
    id: 'files',
    name: 'Document picker',
    level: 'missing',
    reason: 'Mobitrix cannot choose a file from the system picker yet.',
    enhance: 'Add document picker handling for upload flows.',
    packages: [
      'react-native-document-picker',
      '@react-native-documents/picker',
    ],
  },
  {
    id: 'share',
    name: 'Share sheet',
    level: 'missing',
    reason: 'Mobitrix cannot complete the system share sheet yet.',
    enhance: 'Add share-sheet open and dismiss handling.',
    apis: ['Share.share'],
  },
  {
    id: 'push',
    name: 'Push notifications',
    level: 'missing',
    reason:
      'Mobitrix cannot open a push notification and follow its screen yet.',
    enhance: 'Add notification open and deep-link follow-up.',
    packages: [
      '@react-native-firebase/messaging',
      'react-native-push-notification',
      '@notifee/react-native',
    ],
  },
  {
    id: 'biometrics',
    name: 'Face ID / fingerprint login',
    level: 'partial',
    reason:
      'Mobitrix can cancel a biometric prompt, but it cannot complete a successful biometric login.',
    enhance: 'Add simulator biometric enrollment and success handling.',
    packages: ['react-native-biometrics', 'react-native-touch-id'],
    apis: ['TouchID', 'Biometric'],
  },
  {
    id: 'payments',
    name: 'Payment sheet',
    level: 'missing',
    reason: 'Mobitrix cannot fill a native payment sheet yet.',
    enhance: 'Add payment-sheet handling for card entry and confirm.',
    packages: ['@stripe/stripe-react-native', 'react-native-payments'],
  },
  {
    id: 'bottom-sheet',
    name: 'Bottom sheet',
    level: 'missing',
    reason:
      'Mobitrix has no dedicated bottom-sheet open, drag, or close handling.',
    enhance: 'Add bottom sheet wait, expand, and dismiss actions.',
    packages: ['@gorhom/bottom-sheet', 'react-native-bottom-sheet'],
    tags: ['BottomSheet'],
  },
  {
    id: 'drawer',
    name: 'Drawer navigation',
    level: 'partial',
    reason:
      'Mobitrix can tap a drawer item if it has a testID, but it does not open the drawer by gesture yet.',
    enhance: 'Add openDrawer and closeDrawer actions.',
    packages: ['@react-navigation/drawer'],
    apis: ['createDrawerNavigator', 'openDrawer'],
  },
];

export function findCapabilityGaps(appDir: string): GapReport {
  const files = listFiles(appDir, ['.js', '.jsx', '.ts', '.tsx']);
  const packageNames = readPackageNames(appDir);
  const hits = new Map<string, Set<string>>();

  for (const spec of CAPABILITIES) {
    hits.set(spec.id, new Set());
    for (const pkg of spec.packages ?? []) {
      if (packageNames.has(pkg)) {
        hits.get(spec.id)?.add('package.json');
      }
    }
  }

  for (const file of files) {
    const source = readText(file);
    const relative = path.relative(appDir, file);
    for (const spec of CAPABILITIES) {
      if (sourceUsesCapability(source, spec)) {
        hits.get(spec.id)?.add(relative);
      }
    }
  }

  const gaps = CAPABILITIES.flatMap((spec) => {
    const found = [...(hits.get(spec.id) ?? [])].sort();
    if (found.length === 0 || spec.level === 'supported') {
      return [];
    }
    return [
      {
        id: spec.id,
        name: spec.name,
        level: spec.level,
        files: found,
        reason: spec.reason,
        enhance: spec.enhance,
      },
    ];
  });

  return {
    appDir,
    filesScanned: files.length,
    gaps,
  };
}

export function formatGapMarkdown(report: GapReport): string {
  const missing = report.gaps.filter((gap) => gap.level === 'missing');
  const partial = report.gaps.filter((gap) => gap.level === 'partial');
  const lines = [
    '# Mobitrix capability gaps',
    '',
    'This file records standard React Native components and handling used in the app that Mobitrix does not fully support yet.',
    'Custom app components are ignored.',
    '',
    '## What to do',
    '',
    '1. Keep this `.md` file as the gap record.',
    '2. Ask a developer or team member to review it.',
    '3. That person can share it with the Mobitrix maintainer if the package needs an update.',
    '4. Do not send this file yourself unless a developer asks you to.',
    '',
    '## Privacy rule',
    '',
    'To fill remaining gaps, do not share tokens or private keys with us.',
    'Further than that, we will not restrict.',
    '',
    `App directory: \`${path.basename(report.appDir) || '.'}\``,
    `Files scanned: ${report.filesScanned}`,
    '',
    '## Needs package support',
    '',
    ...(missing.length ? missing.flatMap((gap) => formatGap(gap)) : ['- none']),
    '',
    '## Partial support',
    '',
    ...(partial.length ? partial.flatMap((gap) => formatGap(gap)) : ['- none']),
    '',
    '## For the developer or team member',
    '',
    '1. Review `mobitrix-report/gaps.md`.',
    '2. Confirm the listed components are standard React Native controls, not custom app components.',
    '3. Share the cleaned file at https://github.com/Rohit687/react-native-mobitrix/issues.',
    '4. Use a title such as `Gap: WebView handling missing`.',
    '5. Include the component name, the screen file, and what the test should do.',
    '6. To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.',
    '7. To add the missing handling in the package, open an issue, implement the runner support, run `yarn lint`, `yarn typecheck`, and `yarn test`, then open a pull request.',
    '',
  ];
  return `${redactSecrets(lines.join('\n'))}\n`;
}

export function formatGapJson(report: GapReport): string {
  return `${JSON.stringify(sanitizeGapReport(report), null, 2)}\n`;
}

export function sanitizeGapReport(report: GapReport): GapReport {
  return {
    appDir: path.basename(report.appDir) || '.',
    filesScanned: report.filesScanned,
    gaps: report.gaps.map((gap) => ({
      ...gap,
      files: gap.files.map((file) => redactSecrets(file)),
      reason: redactSecrets(gap.reason),
      enhance: redactSecrets(gap.enhance),
    })),
  };
}

export function redactSecrets(value: string): string {
  return value
    .replace(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
      '[redacted-private-key]'
    )
    .replace(
      /\b([A-Za-z0-9_]*(?:api[_-]?key|token|secret|password|passwd|authorization)|bearer)\b\s*[:=]\s*['"]?[^'"\s]+/gi,
      '$1=[redacted]'
    )
    .replace(/\bBearer\s+[A-Za-z0-9._\-+=/]+/gi, 'Bearer [redacted]')
    .replace(/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, '[redacted-token]')
    .replace(/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[redacted-token]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[redacted-token]')
    .replace(
      /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]+\.[A-Za-z0-9._-]+\b/g,
      '[redacted-token]'
    );
}

function formatGap(gap: CapabilityGap): string[] {
  return [
    `### ${gap.name}`,
    '',
    `- Status: ${gap.level}`,
    `- Why: ${gap.reason}`,
    `- Enhance: ${gap.enhance}`,
    `- Found in: ${gap.files.map((file) => `\`${file}\``).join(', ')}`,
    '',
  ];
}

function sourceUsesCapability(source: string, spec: CapabilitySpec): boolean {
  for (const tag of spec.tags ?? []) {
    if (new RegExp(`<${tag}\\b`).test(source)) {
      return true;
    }
  }
  for (const api of spec.apis ?? []) {
    if (source.includes(api)) {
      return true;
    }
  }
  for (const pkg of spec.packages ?? []) {
    if (source.includes(`'${pkg}'`) || source.includes(`"${pkg}"`)) {
      return true;
    }
  }
  return false;
}

function readPackageNames(appDir: string): Set<string> {
  const filePath = path.join(appDir, 'package.json');
  if (!exists(filePath)) {
    return new Set();
  }
  try {
    const parsed = JSON.parse(readText(filePath)) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return new Set([
      ...Object.keys(parsed.dependencies ?? {}),
      ...Object.keys(parsed.devDependencies ?? {}),
    ]);
  } catch {
    return new Set();
  }
}
