export type PlatformName = 'ios' | 'android';

export type DeviceTarget = 'device' | 'emulator' | 'simulator';

export type RunTarget = DeviceTarget | 'auto';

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
  session?: boolean;
  values?: ValueMap;
  steps: TestStep[];
};

export type ValueMap = Record<string, string | string[]>;

export type Credential = {
  email: string;
  password: string;
  name: string;
};

export type IdRole =
  | 'splashScreen'
  | 'splashContinue'
  | 'onboardingScreen'
  | 'onboardingSkip'
  | 'onboardingNext'
  | 'loginScreen'
  | 'loginEmail'
  | 'loginPassword'
  | 'loginSubmit'
  | 'loginError'
  | 'loginGoRegister'
  | 'loginForgot'
  | 'registerScreen'
  | 'registerName'
  | 'registerEmail'
  | 'registerPassword'
  | 'registerConfirm'
  | 'registerSubmit'
  | 'registerError'
  | 'registerGoLogin'
  | 'forgotScreen'
  | 'forgotEmail'
  | 'forgotSubmit'
  | 'forgotSuccess'
  | 'forgotBack'
  | 'homeScreen'
  | 'homeScroll'
  | 'tabHome'
  | 'tabSearch'
  | 'tabFeed'
  | 'tabProfile'
  | 'tabSettings'
  | 'searchScreen'
  | 'searchInput'
  | 'feedScreen'
  | 'feedList'
  | 'profileScreen'
  | 'profileEdit'
  | 'profileLogout'
  | 'editProfileScreen'
  | 'editBio'
  | 'editSave'
  | 'settingsScreen'
  | 'settingsNotifications'
  | 'settingsDark'
  | 'settingsScroll';

export type IdMap = Partial<Record<IdRole, string>>;

export type MobitrixConfig = {
  appDir: string;
  testsDir: string;
  outputDir: string;
  metroPort: number;
  credentials: Credential[];
  values: ValueMap;
  ids: IdMap;
  ios: {
    bundleId: string;
    scheme: string;
    simulator?: string;
    udid?: string;
    device?: string;
    developmentTeam?: string;
  };
  android: {
    packageName: string;
    activity: string;
    avd?: string;
    serial?: string;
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
