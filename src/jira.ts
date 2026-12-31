import path from 'node:path';
import { detectIds, resolveIds } from './ids';
import { exists, listFiles, readText, writeText } from './fsutil';
import { serializeTestCase } from './parse';
import { reviewProject } from './review';
import { writeConfig } from './setup';
import type {
  IdMap,
  MobitrixConfig,
  ReviewReport,
  TestCase,
  TestStep,
} from './types';

export type JiraTicket = {
  key: string;
  summary: string;
  description: string;
};

export type JiraConvertResult = {
  tickets: JiraTicket[];
  files: string[];
  configPath: string;
};

export async function convertJiraTickets(
  config: MobitrixConfig,
  options: { project?: string } = {}
): Promise<JiraConvertResult> {
  const report = reviewProject(config.appDir);
  const ids = resolveIds(report, config.ids);
  const tickets = [
    ...readLocalTickets(config.appDir),
    ...(await fetchRemoteTickets(config, options.project)),
  ];
  const unique = dedupeTickets(tickets);
  const outputDir = path.join(config.testsDir, 'from-jira');
  const files: string[] = [];
  const discoveredIds: IdMap = { ...ids };
  const values = { ...config.values };

  unique.forEach((ticket, index) => {
    const testCase = ticketToCase(ticket, discoveredIds, report);
    collectIds(ticket, discoveredIds);
    collectValues(ticket, values);
    const slug = `${ticket.key}-${ticket.summary}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filePath = path.join(
      outputDir,
      `${String(index + 1).padStart(2, '0')}-${slug}.mobitrix.json`
    );
    writeText(filePath, serializeTestCase(testCase));
    files.push(filePath);
  });

  const next: MobitrixConfig = {
    ...config,
    ids: discoveredIds,
    values,
    jira: {
      ...config.jira,
      project: options.project ?? config.jira?.project,
      tickets: unique.map((ticket) => ticket.key),
    },
  };
  const configPath = writeConfig(next);
  return { tickets: unique, files, configPath };
}

export function ticketToCase(
  ticket: JiraTicket,
  ids: IdMap,
  report: ReviewReport
): TestCase {
  const text = `${ticket.summary}\n${ticket.description}`;
  const steps: TestStep[] = [
    { action: 'launch' },
    { action: 'allowPermission' },
  ];
  const lower = text.toLowerCase();

  if (/login|sign in|signin/.test(lower)) {
    steps.push(...loginSteps(ids, lower));
  }
  if (/otp|verification code|one time/.test(lower) && ids.otpInput) {
    steps.push(
      {
        action: 'waitFor',
        testID: ids.otpScreen ?? ids.otpInput,
        timeoutMs: 20000,
      },
      {
        action: 'request',
        method: 'GET',
        url: '${MOBITRIX_API_BASE}/test/otp?email=${MOBITRIX_EMAIL}',
        status: 200,
        save: { MOBITRIX_OTP: 'otp' },
      },
      { action: 'type', testID: ids.otpInput, text: '${MOBITRIX_OTP}' }
    );
    if (ids.otpSubmit) {
      steps.push({ action: 'tap', testID: ids.otpSubmit });
    }
  }

  for (const step of parseTicketLines(text, ids, report)) {
    steps.push(step);
  }

  const screens = mentionedScreens(text, report, ids);
  for (const screen of screens) {
    steps.push({ action: 'waitFor', testID: screen, timeoutMs: 15000 });
  }
  if (
    screens.length === 0 &&
    ids.homeScreen &&
    /login|home|success/.test(lower)
  ) {
    steps.push({ action: 'waitFor', testID: ids.homeScreen, timeoutMs: 15000 });
  }
  if (/logout|sign out/.test(lower) && ids.profileLogout) {
    if (ids.tabProfile) {
      steps.push({ action: 'tap', testID: ids.tabProfile });
    }
    steps.push({ action: 'tap', testID: ids.profileLogout });
  }

  return {
    name: `${ticket.key}: ${ticket.summary}`.trim(),
    session: /login|otp|home|after login/.test(lower),
    steps: uniqueSteps(steps),
  };
}

function loginSteps(ids: IdMap, lower: string): TestStep[] {
  if (ids.loginPhone && /phone|mobile/.test(lower) && !ids.loginEmail) {
    return [
      {
        action: 'waitFor',
        testID: ids.loginScreen ?? ids.loginPhone,
        timeoutMs: 20000,
      },
      { action: 'type', testID: ids.loginPhone, text: '${MOBITRIX_PHONE}' },
      { action: 'hideKeyboard' },
      {
        action: 'tap',
        testID: ids.loginPhoneSubmit ?? ids.loginSubmit ?? ids.loginPhone,
      },
    ];
  }
  if (!(ids.loginEmail && ids.loginPassword && ids.loginSubmit)) {
    return [];
  }
  return [
    {
      action: 'waitFor',
      testID: ids.loginScreen ?? ids.loginEmail,
      timeoutMs: 20000,
    },
    { action: 'type', testID: ids.loginEmail, text: '${MOBITRIX_EMAIL}' },
    { action: 'type', testID: ids.loginPassword, text: '${MOBITRIX_PASSWORD}' },
    { action: 'hideKeyboard' },
    { action: 'tap', testID: ids.loginSubmit },
  ];
}

function parseTicketLines(
  text: string,
  ids: IdMap,
  report: ReviewReport
): TestStep[] {
  const steps: TestStep[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[-*+\d.)\s]+/, '').trim();
    if (!line) {
      continue;
    }
    const typedId = line.match(
      /(?:type|enter|fill)\s+["']?([^"']+)["']?\s+(?:in|into|on)\s+[`"']?([A-Za-z0-9_.:-]+)[`"']?/i
    );
    const tapId = line.match(
      /(?:tap|press|click|open)\s+[`"']([A-Za-z0-9_.:-]+)[`"']/i
    );
    const seeId = line.match(
      /(?:see|show|visible|land on|open)\s+[`"']?([A-Za-z0-9_.:-]*screen|[A-Za-z0-9_.:-]+)[`"']?/i
    );
    const url = line.match(
      /(?:open|deep link|link)\s+(https?:\/\/\S+|[a-z][a-z0-9+.-]*:\/\/\S+)/i
    );
    if (/allow (?:the )?permission|tap allow/i.test(line)) {
      steps.push({ action: 'allowPermission' });
    } else if (url?.[1]) {
      steps.push({ action: 'openUrl', url: url[1] });
    } else if (typedId?.[1] && typedId[2]) {
      steps.push({ action: 'type', testID: typedId[2], text: typedId[1] });
    } else if (tapId?.[1]) {
      steps.push({ action: 'tap', testID: tapId[1] });
    } else if (/scroll/i.test(line)) {
      steps.push({ action: 'scroll', direction: 'down' });
    } else if (seeId?.[1] && looksLikeId(seeId[1], report, ids)) {
      steps.push({ action: 'expectVisible', testID: seeId[1] });
    }
  }
  return steps;
}

function mentionedScreens(
  text: string,
  report: ReviewReport,
  ids: IdMap
): string[] {
  const found = new Set<string>();
  for (const id of [
    ...report.testIDs,
    ...Object.values(ids).filter((value): value is string => Boolean(value)),
  ]) {
    if (
      text.includes(id) &&
      (id.endsWith('-screen') || id.startsWith('tab-'))
    ) {
      found.add(id);
    }
  }
  return [...found];
}

function looksLikeId(value: string, report: ReviewReport, ids: IdMap): boolean {
  return (
    report.testIDs.includes(value) ||
    Object.values(ids).includes(value) ||
    value.includes('-')
  );
}

function collectIds(ticket: JiraTicket, ids: IdMap): void {
  const text = `${ticket.summary}\n${ticket.description}`;
  const detected = detectIds(
    [...text.matchAll(/[`"']([A-Za-z0-9_.:-]+)[`"']/g)].map(
      (match) => match[1] ?? ''
    )
  );
  for (const [role, value] of Object.entries(detected)) {
    if (value && !ids[role]) {
      ids[role] = value;
    }
  }
}

function collectValues(
  ticket: JiraTicket,
  values: MobitrixConfig['values']
): void {
  const text = `${ticket.summary}\n${ticket.description}`;
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = text.match(/\b\d{10}\b/)?.[0];
  if (email && !values.email) {
    values.email = email;
  }
  if (phone && !values.phone) {
    values.phone = phone;
  }
}

function readLocalTickets(appDir: string): JiraTicket[] {
  const roots = [
    appDir,
    path.join(appDir, 'jira'),
    path.join(appDir, 'tickets'),
    path.join(appDir, 'docs', 'jira'),
  ];
  const files = roots.flatMap((root) =>
    exists(root)
      ? listFiles(root, ['.json', '.csv', '.md', '.txt'], ['e2e', 'src'])
      : []
  );
  const tickets: JiraTicket[] = [];
  for (const file of files) {
    const base = path.basename(file).toLowerCase();
    if (
      base === 'mobitrix.config.json' ||
      base.endsWith('.mobitrix.json') ||
      base === 'package.json' ||
      base === 'tsconfig.json'
    ) {
      continue;
    }
    const contents = readText(file);
    if (
      file.endsWith('.csv') ||
      /issue key|summary/i.test(contents.slice(0, 200))
    ) {
      tickets.push(...parseCsvTickets(contents));
    } else if (file.endsWith('.json')) {
      tickets.push(...parseJsonTickets(contents));
    } else if (
      /jira|acceptance criteria|issue key|[A-Z][A-Z0-9]+-\d+/.test(contents)
    ) {
      tickets.push(...parseTextTickets(contents, path.basename(file)));
    }
  }
  return tickets;
}

async function fetchRemoteTickets(
  config: MobitrixConfig,
  projectFlag?: string
): Promise<JiraTicket[]> {
  const baseUrl = (
    process.env.JIRA_BASE_URL ||
    config.jira?.baseUrl ||
    ''
  ).replace(/\/+$/, '');
  const project =
    projectFlag || process.env.JIRA_PROJECT || config.jira?.project;
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  if (!baseUrl || !project || !email || !token) {
    return [];
  }
  const jql = encodeURIComponent(`project=${project} ORDER BY created ASC`);
  const response = await fetch(
    `${baseUrl}/rest/api/3/search?jql=${jql}&maxResults=50&fields=summary,description`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`,
        Accept: 'application/json',
      },
    }
  );
  if (!response.ok) {
    throw new Error(
      `Jira request failed with ${response.status}. Check JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, and the project key.`
    );
  }
  const body = (await response.json()) as { issues?: unknown[] };
  return parseJsonTickets(JSON.stringify(body));
}

export function parseJsonTickets(contents: string): JiraTicket[] {
  try {
    const raw = JSON.parse(contents) as unknown;
    const issues = Array.isArray(raw)
      ? raw
      : raw &&
          typeof raw === 'object' &&
          Array.isArray((raw as { issues?: unknown[] }).issues)
        ? ((raw as { issues: unknown[] }).issues ?? [])
        : raw && typeof raw === 'object' && (raw as { key?: string }).key
          ? [raw]
          : [];
    return issues
      .map((issue, index) => normalizeIssue(issue, index))
      .filter((ticket): ticket is JiraTicket => Boolean(ticket));
  } catch {
    return [];
  }
}

export function parseCsvTickets(contents: string): JiraTicket[] {
  const rows = parseCsv(contents);
  if (rows.length < 2) {
    return [];
  }
  const header = rows[0]?.map((cell) => cell.toLowerCase()) ?? [];
  const keyIndex = header.findIndex((cell) =>
    ['issue key', 'key', 'issue id'].includes(cell)
  );
  const summaryIndex = header.findIndex((cell) =>
    ['summary', 'title'].includes(cell)
  );
  const descriptionIndex = header.findIndex((cell) =>
    ['description', 'acceptance criteria', 'details'].includes(cell)
  );
  if (summaryIndex < 0) {
    return [];
  }
  return rows.slice(1).flatMap((row, index) => {
    const summary = row[summaryIndex]?.trim();
    if (!summary) {
      return [];
    }
    return [
      {
        key: row[keyIndex]?.trim() || `JIRA-${index + 1}`,
        summary,
        description: row[descriptionIndex] ?? '',
      },
    ];
  });
}

export function parseTextTickets(
  contents: string,
  fallback: string
): JiraTicket[] {
  const blocks = contents.split(/\n(?=# |\b[A-Z][A-Z0-9]+-\d+\b)/);
  return blocks.flatMap((block, index) => {
    const key =
      block.match(/\b([A-Z][A-Z0-9]+-\d+)\b/)?.[1] ?? `JIRA-${index + 1}`;
    const summary =
      block
        .split(/\r?\n/)
        .map((line) => line.replace(/^#+\s*/, '').trim())
        .find((line) => line && !line.startsWith(key)) ?? fallback;
    if (!summary) {
      return [];
    }
    return [{ key, summary, description: block }];
  });
}

function normalizeIssue(issue: unknown, index: number): JiraTicket | undefined {
  if (!issue || typeof issue !== 'object') {
    return undefined;
  }
  const value = issue as {
    key?: string;
    summary?: string;
    description?: unknown;
    fields?: { summary?: string; description?: unknown };
  };
  const summary = value.fields?.summary ?? value.summary;
  if (!summary) {
    return undefined;
  }
  return {
    key: value.key ?? `JIRA-${index + 1}`,
    summary,
    description: flattenDescription(
      value.fields?.description ?? value.description
    ),
  };
}

function flattenDescription(value: unknown): string {
  if (!value) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(flattenDescription).join('\n');
  }
  if (typeof value === 'object') {
    const node = value as { text?: string; content?: unknown };
    return [node.text ?? '', flattenDescription(node.content)]
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

function parseCsv(contents: string): string[][] {
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < contents.length; i += 1) {
    const char = contents[i];
    if (char === '"') {
      if (quoted && contents[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(current);
      current = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && contents[i + 1] === '\n') {
        i += 1;
      }
      row.push(current);
      if (row.some((cell) => cell.trim())) {
        rows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += char;
    }
  }
  if (current || row.length) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}

function dedupeTickets(tickets: JiraTicket[]): JiraTicket[] {
  const seen = new Set<string>();
  return tickets.filter((ticket) => {
    const key = `${ticket.key}:${ticket.summary}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function uniqueSteps(steps: TestStep[]): TestStep[] {
  const seen = new Set<string>();
  return steps.filter((step) => {
    const key = JSON.stringify(step);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
