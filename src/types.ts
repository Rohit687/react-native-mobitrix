export type PlatformName = 'ios' | 'android';

export type StepAction =
  | 'launch'
  | 'relaunch'
  | 'waitFor'
  | 'tap'
  | 'type'
  | 'clear'
  | 'scroll'
  | 'swipe'
  | 'back'
  | 'hideKeyboard'
  | 'expectVisible'
  | 'expectNotVisible'
  | 'expectText'
  | 'sleep'
  | 'screenshot';

export type TestStep = {
  action: StepAction;
  testID?: string;
  text?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  timeoutMs?: number;
  ms?: number;
  name?: string;
};

export type TestCase = {
  name: string;
  platforms?: PlatformName[];
  steps: TestStep[];
};

export type TestrixConfig = {
  appDir: string;
  testsDir: string;
  outputDir: string;
  metroPort: number;
  credentials: {
    email: string;
    password: string;
    name: string;
  };
  ios: {
    bundleId: string;
    scheme: string;
    simulator?: string;
  };
  android: {
    packageName: string;
    activity: string;
    avd?: string;
  };
};

export type ReviewFinding = {
  level: 'info' | 'warn' | 'error';
  message: string;
  file?: string;
};

export type ReviewReport = {
  filesScanned: number;
  testIDs: string[];
  screens: string[];
  hasLogin: boolean;
  hasRegister: boolean;
  hasScroll: boolean;
  hasTabs: boolean;
  hasNavigation: boolean;
  interactiveWithoutTestID: Array<{ file: string; hint: string }>;
  findings: ReviewFinding[];
};

export type ConvertResult = {
  source: string;
  format: string;
  output: string;
  testCase: TestCase;
};

export type StepResult = {
  action: StepAction;
  ok: boolean;
  detail?: string;
};

export type CaseResult = {
  name: string;
  platform: PlatformName;
  ok: boolean;
  steps: StepResult[];
  error?: string;
};

export type UiNode = {
  testID: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
