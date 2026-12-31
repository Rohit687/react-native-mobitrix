import path from 'node:path';
import { listFiles, readText } from './fsutil';
import type { ReviewFinding, ReviewReport } from './types';

const TEST_ID_RE = /(?:testID|nativeID)\s*=\s*(?:\{\s*)?['"`]([^'"`]+)['"`]/g;
const INTERACTIVE_RE =
  /<(TextInput|Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|Button|Switch|ScrollView|FlatList|SectionList)\b([^>]*?)(\/?)>/g;

export function reviewProject(appDir: string): ReviewReport {
  const files = listFiles(appDir, ['.js', '.jsx', '.ts', '.tsx']);
  const testIDs = new Set<string>();
  const screens = new Set<string>();
  const interactiveWithoutTestID: ReviewReport['interactiveWithoutTestID'] = [];
  const findings: ReviewFinding[] = [];
  let hasLogin = false;
  let hasRegister = false;
  let hasOtp = false;
  let hasScroll = false;
  let hasTabs = false;
  let hasNavigation = false;

  for (const file of files) {
    const source = readText(file);
    const relative = path.relative(appDir, file);
    const lower = `${relative}\n${source}`.toLowerCase();

    if (lower.includes('login')) {
      hasLogin = true;
    }
    if (
      lower.includes('register') ||
      lower.includes('signup') ||
      lower.includes('sign up')
    ) {
      hasRegister = true;
    }
    if (
      lower.includes('otp') ||
      lower.includes('one time') ||
      lower.includes('verification code')
    ) {
      hasOtp = true;
    }
    if (
      source.includes('ScrollView') ||
      source.includes('FlatList') ||
      source.includes('SectionList')
    ) {
      hasScroll = true;
    }
    if (
      lower.includes('tab-') ||
      lower.includes('bottom') ||
      lower.includes('tabbar')
    ) {
      hasTabs = true;
    }
    if (
      lower.includes('navigation') ||
      lower.includes('navigate') ||
      source.includes('Stack')
    ) {
      hasNavigation = true;
    }

    const screenMatch = relative.match(/screens\/([A-Za-z0-9]+)/);
    if (screenMatch?.[1]) {
      screens.add(screenMatch[1]);
    }

    for (const match of source.matchAll(TEST_ID_RE)) {
      if (match[1]) {
        testIDs.add(match[1]);
      }
    }

    INTERACTIVE_RE.lastIndex = 0;
    let interactive: RegExpExecArray | null;
    while ((interactive = INTERACTIVE_RE.exec(source))) {
      const tag = interactive[1] ?? 'component';
      const attrs = interactive[2] ?? '';
      if (!/\btestID\s*=/.test(attrs) && !/\bnativeID\s*=/.test(attrs)) {
        interactiveWithoutTestID.push({
          file: relative,
          hint: `${tag} is missing testID`,
        });
      }
    }
  }

  if (testIDs.size === 0) {
    findings.push({
      level: 'error',
      message:
        'No testID values were found. Add testID to screens, inputs, buttons, tabs, and list rows.',
    });
  } else {
    findings.push({
      level: 'info',
      message: `Found ${testIDs.size} testID value(s) across ${files.length} source file(s).`,
    });
  }

  if (interactiveWithoutTestID.length > 0) {
    findings.push({
      level: 'warn',
      message: `${interactiveWithoutTestID.length} interactive element(s) are missing testID.`,
    });
  }

  if (hasLogin && ![...testIDs].some((id) => id.includes('login'))) {
    findings.push({
      level: 'warn',
      message: 'Login UI was detected, but no login-* testIDs were found.',
    });
  }

  return {
    filesScanned: files.length,
    testIDs: [...testIDs].sort(),
    screens: [...screens].sort(),
    hasLogin,
    hasRegister,
    hasOtp,
    hasScroll,
    hasTabs,
    hasNavigation,
    interactiveWithoutTestID,
    findings,
  };
}

export function formatReviewMarkdown(
  report: ReviewReport,
  appDir: string
): string {
  const lines = [
    '# Mobitrix code review',
    '',
    `App directory: \`${appDir}\``,
    `Files scanned: ${report.filesScanned}`,
    '',
    '## Detected flows',
    '',
    `- Login: ${report.hasLogin ? 'yes' : 'no'}`,
    `- OTP: ${report.hasOtp ? 'yes' : 'no'}`,
    `- Register: ${report.hasRegister ? 'yes' : 'no'}`,
    `- Scroll / lists: ${report.hasScroll ? 'yes' : 'no'}`,
    `- Tabs: ${report.hasTabs ? 'yes' : 'no'}`,
    `- Navigation: ${report.hasNavigation ? 'yes' : 'no'}`,
    '',
    '## Screens',
    '',
    ...(report.screens.length
      ? report.screens.map((name) => `- ${name}`)
      : ['- none detected']),
    '',
    '## testIDs',
    '',
    ...(report.testIDs.length
      ? report.testIDs.map((id) => `- \`${id}\``)
      : ['- none']),
    '',
    '## Findings',
    '',
    ...report.findings.map(
      (finding) => `- **${finding.level}**: ${finding.message}`
    ),
    '',
  ];

  lines.push(
    '## Capability gaps',
    '',
    'Run `npx mobitrix gaps --app .` or open `gaps.md` in this report folder.',
    'That `.md` file records standard components or handling Mobitrix does not fully support yet.',
    'Ask a developer or team member to share it. To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.',
    ''
  );

  if (report.interactiveWithoutTestID.length) {
    lines.push('## Missing testIDs', '');
    for (const item of report.interactiveWithoutTestID.slice(0, 50)) {
      lines.push(`- ${item.file}: ${item.hint}`);
    }
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}
