import path from 'node:path';
import { ensureDir, writeText } from './fsutil';
import { redactSecrets } from './gaps';
import type {
  IssueKind,
  PlatformName,
  RuntimeIssue,
  StepAction,
  UiNode,
} from './types';

const CRASH_RE =
  /has stopped|keeps stopping|unfortunately,.+has stopped|fatal exception|sigsegv|sigabrt|exc_crash|application crashed|app has crashed/i;
const ANR_RE =
  /isn't responding|is not responding|not responding|aerr_wait|\banr\b/i;
const REDBOX_RE =
  /render error|console error|logbox|redbox|unhandled promise|invariant violation|exceptionsmanager|possible unhandled/i;
const GLITCH_RE =
  /something went wrong|unexpected error|unable to load|network request failed|failed to load|error boundary/i;

export type OverlayHit = {
  kind: IssueKind;
  message: string;
};

export function visibleLabels(nodes: UiNode[], extra: string[] = []): string[] {
  return [
    ...nodes.flatMap((node) => [node.testID, node.text].filter(Boolean)),
    ...extra.filter(Boolean),
  ];
}

export function screenFromNodes(
  nodes: UiNode[],
  fallback = 'unknown-screen'
): string {
  const screens = nodes
    .map((node) => node.testID)
    .filter((id) => id.endsWith('-screen') || id.startsWith('screen-'));
  return screens.at(-1) ?? fallback;
}

export function detectOverlayIssue(texts: string[]): OverlayHit | undefined {
  const blob = texts.join('\n');
  if (ANR_RE.test(blob)) {
    return {
      kind: 'anr',
      message: 'The app stopped responding.',
    };
  }
  if (CRASH_RE.test(blob)) {
    return {
      kind: 'crash',
      message: 'The app crashed or showed a crash dialog.',
    };
  }
  if (REDBOX_RE.test(blob)) {
    return {
      kind: 'redbox',
      message: 'React Native showed a redbox or LogBox error.',
    };
  }
  if (GLITCH_RE.test(blob)) {
    return {
      kind: 'glitch',
      message: 'The screen showed an error or glitch message.',
    };
  }
  return undefined;
}

export function isBlankScreen(nodes: UiNode[]): boolean {
  return nodes.filter((node) => node.testID || node.text).length === 0;
}

export function detectFlicker(samples: UiNode[][]): string | undefined {
  if (samples.length < 3) {
    return undefined;
  }

  const ids = new Set(
    samples.flatMap((sample) =>
      sample.map((node) => node.testID).filter(Boolean)
    )
  );
  for (const id of ids) {
    const positions: number[] = [];
    for (const sample of samples) {
      const node = sample.find((item) => item.testID === id);
      if (node) {
        positions.push(node.y);
      }
    }
    if (positions.length < 3) {
      continue;
    }
    let changes = 0;
    let lastDir = 0;
    for (let index = 1; index < positions.length; index += 1) {
      const delta = (positions[index] ?? 0) - (positions[index - 1] ?? 0);
      if (Math.abs(delta) < 8) {
        continue;
      }
      const dir = delta > 0 ? 1 : -1;
      if (lastDir !== 0 && dir !== lastDir) {
        changes += 1;
      }
      lastDir = dir;
    }
    if (changes >= 2) {
      return `Scroll flicker on "${id}": the control jumped back and forth.`;
    }
  }

  const fingerprints = samples.map(sampleFingerprint);
  const first = fingerprints[0];
  const last = fingerprints[fingerprints.length - 1];
  if (
    first &&
    first === last &&
    fingerprints.some(
      (item, index) =>
        index > 0 && index < fingerprints.length - 1 && item !== first
    )
  ) {
    return 'Scroll flicker: the screen jumped and then returned.';
  }
  return undefined;
}

export function fatalIssue(kind: IssueKind): boolean {
  return kind === 'crash' || kind === 'anr' || kind === 'redbox';
}

export function sanitizeIssue(issue: RuntimeIssue): RuntimeIssue {
  return {
    ...issue,
    message: redactSecrets(issue.message),
    evidence: issue.evidence ? redactSecrets(issue.evidence) : undefined,
    screen: redactSecrets(issue.screen),
    caseName: redactSecrets(issue.caseName),
  };
}

export function formatIssueMarkdown(issues: RuntimeIssue[]): string {
  const clean = issues.map(sanitizeIssue);
  const lines = [
    '# Mobitrix E2E issues',
    '',
    'This file records crashes, freezes, redboxes, blank screens, scroll flicker, and other glitches found while the tests ran.',
    'Each item includes the platform, test case, step, and screen where the issue appeared.',
    '',
    `Issues found: ${clean.length}`,
    '',
  ];

  if (clean.length === 0) {
    lines.push('No runtime issues were recorded.', '');
    return `${lines.join('\n')}\n`;
  }

  clean.forEach((issue, index) => {
    lines.push(`## ${index + 1}. ${issue.kind} on ${issue.platform}`);
    lines.push('');
    lines.push(`- Case: ${issue.caseName}`);
    lines.push(`- Step: ${issue.stepIndex} (\`${issue.action}\`)`);
    if (issue.testID) {
      lines.push(`- Control: \`${issue.testID}\``);
    }
    lines.push(`- Screen: \`${issue.screen}\``);
    lines.push(`- What happened: ${issue.message}`);
    if (issue.visibleIds && issue.visibleIds.length > 0) {
      lines.push(`- Visible IDs: ${issue.visibleIds.join(', ')}`);
    }
    if (issue.screenshot) {
      lines.push(`- Screenshot: \`${issue.screenshot}\``);
    }
    if (issue.evidence) {
      lines.push(`- Evidence: ${issue.evidence}`);
    }
    lines.push(`- Time: ${issue.at}`);
    lines.push('');
  });

  return `${lines.join('\n')}\n`;
}

export function writeIssueReports(
  outputDir: string,
  issues: RuntimeIssue[]
): { markdownPath: string; jsonPath: string } {
  ensureDir(outputDir);
  const clean = issues.map(sanitizeIssue);
  const markdownPath = path.join(outputDir, 'issues.md');
  const jsonPath = path.join(outputDir, 'issues.json');
  writeText(markdownPath, formatIssueMarkdown(clean));
  writeText(jsonPath, `${JSON.stringify(clean, null, 2)}\n`);
  return { markdownPath, jsonPath };
}

export function issueScreenshotName(
  issue: Pick<RuntimeIssue, 'platform' | 'kind' | 'screen' | 'stepIndex'>,
  index: number
): string {
  const screen = issue.screen.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'screen';
  return path.join(
    'issues',
    `${String(index).padStart(2, '0')}-${issue.platform}-${issue.kind}-step${issue.stepIndex}-${screen}.png`
  );
}

export function makeIssue(input: {
  kind: IssueKind;
  platform: PlatformName;
  caseName: string;
  stepIndex: number;
  action: StepAction | string;
  testID?: string;
  screen: string;
  message: string;
  evidence?: string;
  screenshot?: string;
  visibleIds?: string[];
}): RuntimeIssue {
  return sanitizeIssue({
    ...input,
    at: new Date().toISOString(),
  });
}

function sampleFingerprint(nodes: UiNode[]): string {
  return nodes
    .filter((node) => node.testID)
    .map((node) => `${node.testID}:${Math.round(node.y)}`)
    .sort()
    .join('|');
}
