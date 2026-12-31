import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  findCapabilityGaps,
  formatGapMarkdown,
  redactSecrets,
  sanitizeGapReport,
} from '../gaps';

test('reports standard components that Mobitrix does not fully support', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mobitrix-gaps-'));
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      dependencies: { 'react-native-webview': '13.0.0' },
    })
  );
  fs.writeFileSync(
    path.join(dir, 'Help.tsx'),
    `import { WebView } from 'react-native-webview';
     export function Help() { return <WebView testID="help-web" />; }`
  );
  fs.writeFileSync(
    path.join(dir, 'LoginForm.tsx'),
    `export function LoginForm() { return null; }`
  );

  const report = findCapabilityGaps(dir);
  expect(report.gaps.some((gap) => gap.id === 'webview')).toBe(true);
  expect(report.gaps.some((gap) => gap.name === 'LoginForm')).toBe(false);
  expect(formatGapMarkdown(report)).toContain(
    'Ask a developer or team member to review it.'
  );
  expect(formatGapMarkdown(report)).toContain(
    'https://github.com/Rohit687/react-native-mobitrix/issues'
  );
  expect(formatGapMarkdown(report)).toContain(
    'To fill remaining gaps, do not share tokens or private keys with us.'
  );
  expect(formatGapMarkdown(report)).toContain(
    'Further than that, we will not restrict.'
  );
});

test('redacts private keys and tokens from a shared gap report', () => {
  expect(redactSecrets('JIRA_API_TOKEN=abc123secret')).toContain('[redacted]');
  expect(
    redactSecrets('-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----')
  ).toBe('[redacted-private-key]');
  const sanitized = sanitizeGapReport({
    appDir: '/Users/me/secret-app',
    filesScanned: 1,
    gaps: [],
  });
  expect(sanitized.appDir).toBe('secret-app');
});
