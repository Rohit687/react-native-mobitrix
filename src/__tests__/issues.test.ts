import {
  detectFlicker,
  detectOverlayIssue,
  formatIssueMarkdown,
  isBlankScreen,
  screenFromNodes,
} from '../issues';
import type { UiNode } from '../types';

function node(testID: string, y: number, text = ''): UiNode {
  return { testID, text, x: 0, y, width: 100, height: 40 };
}

test('finds the current screen from visible testIDs', () => {
  expect(
    screenFromNodes([node('login-email', 10), node('home-screen', 0)])
  ).toBe('home-screen');
});

test('detects crash, freeze, redbox, and glitch text', () => {
  expect(detectOverlayIssue(['Unfortunately, Demo has stopped'])?.kind).toBe(
    'crash'
  );
  expect(detectOverlayIssue(["App isn't responding"])?.kind).toBe('anr');
  expect(detectOverlayIssue(['Render Error', 'LogBox'])?.kind).toBe('redbox');
  expect(detectOverlayIssue(['Something went wrong'])?.kind).toBe('glitch');
});

test('detects scroll flicker when a control jumps back and forth', () => {
  const flicker = detectFlicker([
    [node('feed-row', 100)],
    [node('feed-row', 180)],
    [node('feed-row', 110)],
    [node('feed-row', 190)],
  ]);
  expect(flicker).toMatch(/flicker/i);
});

test('does not treat a normal scroll as flicker', () => {
  expect(
    detectFlicker([
      [node('feed-row', 200)],
      [node('feed-row', 160)],
      [node('feed-row', 120)],
      [node('feed-row', 80)],
    ])
  ).toBeUndefined();
});

test('records where the issue happened in the markdown report', () => {
  const markdown = formatIssueMarkdown([
    {
      kind: 'crash',
      platform: 'android',
      caseName: 'Open feed',
      stepIndex: 4,
      action: 'tap',
      testID: 'tab-feed',
      screen: 'feed-screen',
      message: 'The app crashed or closed during this step.',
      screenshot: 'issues/01-android-crash-step4-feed-screen.png',
      at: '2027-01-01T00:00:00.000Z',
    },
  ]);
  expect(markdown).toContain('feed-screen');
  expect(markdown).toContain('Open feed');
  expect(markdown).toContain('Step: 4');
  expect(markdown).toContain('tab-feed');
  expect(isBlankScreen([])).toBe(true);
});
