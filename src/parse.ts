import type { StepAction, TestCase, TestStep } from './types';

const ACTIONS = new Set<StepAction>([
  'launch',
  'relaunch',
  'waitFor',
  'tap',
  'type',
  'clear',
  'scroll',
  'swipe',
  'back',
  'hideKeyboard',
  'expectVisible',
  'expectNotVisible',
  'expectText',
  'sleep',
  'screenshot',
  'request',
  'openUrl',
  'tapText',
  'allowPermission',
  'dismissAlert',
  'dismissBiometric',
]);

export function parseTestCase(raw: unknown, source = 'test case'): TestCase {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`${source}: expected a JSON object`);
  }
  const value = raw as Record<string, unknown>;
  if (typeof value.name !== 'string' || !value.name.trim()) {
    throw new Error(`${source}: "name" is required`);
  }
  if (!Array.isArray(value.steps) || value.steps.length === 0) {
    throw new Error(`${source}: "steps" must be a non-empty array`);
  }

  const platforms = Array.isArray(value.platforms)
    ? value.platforms.filter(
        (item): item is 'ios' | 'android' =>
          item === 'ios' || item === 'android'
      )
    : undefined;

  return {
    name: value.name.trim(),
    platforms,
    session: typeof value.session === 'boolean' ? value.session : undefined,
    values:
      value.values && typeof value.values === 'object'
        ? (value.values as TestCase['values'])
        : undefined,
    steps: value.steps.map((step, index) =>
      parseStep(step, `${source} step ${index + 1}`)
    ),
  };
}

function parseStep(raw: unknown, source: string): TestStep {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`${source}: expected an object`);
  }
  const value = raw as Record<string, unknown>;
  if (
    typeof value.action !== 'string' ||
    !ACTIONS.has(value.action as StepAction)
  ) {
    throw new Error(`${source}: unknown action "${String(value.action)}"`);
  }
  const action = value.action as StepAction;
  const step: TestStep = { action };

  if (typeof value.testID === 'string') {
    step.testID = value.testID;
  }
  if (typeof value.text === 'string') {
    step.text = value.text;
  }
  if (
    value.direction === 'up' ||
    value.direction === 'down' ||
    value.direction === 'left' ||
    value.direction === 'right'
  ) {
    step.direction = value.direction;
  }
  if (typeof value.timeoutMs === 'number') {
    step.timeoutMs = value.timeoutMs;
  }
  if (typeof value.ms === 'number') {
    step.ms = value.ms;
  }
  if (typeof value.name === 'string') {
    step.name = value.name;
  }
  if (typeof value.url === 'string') {
    step.url = value.url;
  }
  if (typeof value.method === 'string') {
    step.method = value.method;
  }
  if (typeof value.status === 'number') {
    step.status = value.status;
  }
  if (typeof value.body === 'string') {
    step.body = value.body;
  }
  if (
    value.save &&
    typeof value.save === 'object' &&
    !Array.isArray(value.save)
  ) {
    step.save = Object.fromEntries(
      Object.entries(value.save as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string'
      )
    );
  }

  const needsId: StepAction[] = [
    'waitFor',
    'tap',
    'type',
    'clear',
    'expectVisible',
    'expectNotVisible',
    'expectText',
  ];
  if (needsId.includes(action) && !step.testID) {
    throw new Error(`${source}: "${action}" requires testID`);
  }
  if ((action === 'type' || action === 'expectText') && step.text == null) {
    throw new Error(`${source}: "${action}" requires text`);
  }
  if (action === 'request' && !step.url) {
    throw new Error(`${source}: "request" requires url`);
  }
  if (action === 'openUrl' && !step.url) {
    throw new Error(`${source}: "openUrl" requires url`);
  }
  if (action === 'tapText' && !step.text) {
    throw new Error(`${source}: "tapText" requires text`);
  }
  return step;
}

export function serializeTestCase(testCase: TestCase): string {
  return `${JSON.stringify(testCase, null, 2)}\n`;
}
