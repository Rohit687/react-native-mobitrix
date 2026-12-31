import { isSessionCase, primaryCredential } from './credentials';
import type { Credential, TestCase, MobitrixConfig, ValueMap } from './types';

const DEFAULT_VALUES: Record<string, string> = {
  SEARCH: 'react',
  BIO: 'Updated by Mobitrix',
};

export function normalizeValues(input: unknown): Record<string, string[]> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }

  const values: Record<string, string[]> = {};
  for (const [rawKey, rawValue] of Object.entries(
    input as Record<string, unknown>
  )) {
    const key = normalizeKey(rawKey);
    const list = toStringList(rawValue);
    if (key && list.length > 0) {
      values[key] = list;
    }
  }
  return values;
}

export function valuesFromEnv(
  env: Record<string, string | undefined>
): Record<string, string[]> {
  if (!env.MOBITRIX_VALUES) {
    return {};
  }
  try {
    return normalizeValues(JSON.parse(env.MOBITRIX_VALUES));
  } catch {
    throw new Error(
      'MOBITRIX_VALUES must be a JSON object of keys and values or arrays'
    );
  }
}

export function mergeValueMaps(
  ...maps: Array<Record<string, string[]> | undefined>
): Record<string, string[]> {
  const merged: Record<string, string[]> = {};
  for (const map of maps) {
    if (!map) {
      continue;
    }
    for (const [key, list] of Object.entries(map)) {
      merged[key] = list;
    }
  }
  return merged;
}

export function collectConfigValues(
  config: Pick<MobitrixConfig, 'credentials' | 'values'>
): Record<string, string[]> {
  const values = mergeValueMaps(
    Object.fromEntries(
      Object.entries(DEFAULT_VALUES).map(([key, value]) => [key, [value]])
    ),
    normalizeValues(config.values)
  );

  if (config.credentials.length > 0) {
    values.EMAIL = config.credentials.map((item) => item.email);
    values.PASSWORD = config.credentials.map((item) => item.password);
    values.NAME = config.credentials.map((item) => item.name);
  }

  return values;
}

export function zipValueRows(
  values: Record<string, string[]>
): Array<Record<string, string>> {
  const keys = Object.keys(values);
  const length = Math.max(1, ...keys.map((key) => values[key]?.length ?? 1));
  const rows: Array<Record<string, string>> = [];

  for (let index = 0; index < length; index += 1) {
    const row: Record<string, string> = {};
    for (const key of keys) {
      const list = values[key] ?? [''];
      row[key] = list[index % list.length] ?? '';
    }
    rows.push(row);
  }

  return rows;
}

export function rowToVars(
  row: Record<string, string>,
  extra: Record<string, string> = {}
): Record<string, string> {
  const vars: Record<string, string> = { ...extra };
  for (const [key, value] of Object.entries(row)) {
    if (key === 'OTP') {
      continue;
    }
    vars[key] = value;
    vars[`MOBITRIX_${key}`] = value;
  }

  const password = row.PASSWORD ?? extra.MOBITRIX_PASSWORD ?? '';
  vars.MOBITRIX_INVALID_EMAIL = extra.MOBITRIX_INVALID_EMAIL ?? 'not-an-email';
  vars.MOBITRIX_UNKNOWN_EMAIL =
    extra.MOBITRIX_UNKNOWN_EMAIL ?? 'unknown.user@example.com';
  vars.MOBITRIX_WRONG_PASSWORD =
    extra.MOBITRIX_WRONG_PASSWORD ?? `${password || 'password'}-wrong`;
  return vars;
}

export function casePlaceholders(testCase: TestCase): string[] {
  const found = new Set<string>();
  const scan = (value?: string) => {
    if (!value) {
      return;
    }
    for (const match of value.matchAll(/\$\{([A-Za-z0-9_]+)\}/g)) {
      if (match[1]) {
        found.add(normalizeKey(match[1]));
      }
    }
  };

  for (const step of testCase.steps) {
    scan(step.testID);
    scan(step.text);
    scan(step.name);
  }
  return [...found];
}

const CREDENTIAL_KEYS = new Set(['EMAIL', 'PASSWORD', 'NAME']);

export function caseUsesMultiValue(
  testCase: TestCase,
  values: Record<string, string[]>
): boolean {
  const local = normalizeValues(testCase.values);
  return casePlaceholders(testCase).some((key) => {
    if (CREDENTIAL_KEYS.has(key)) {
      return false;
    }
    const list = local[key] ?? values[key] ?? [];
    return list.length > 1;
  });
}

export function planValueRuns(
  cases: TestCase[],
  config: Pick<MobitrixConfig, 'credentials' | 'values'>,
  extraVars: Record<string, string> = {}
): Array<{ testCase: TestCase; vars: Record<string, string> }> {
  const values = collectConfigValues(config);
  const rows = zipValueRows(values);
  const planned: Array<{ testCase: TestCase; vars: Record<string, string> }> =
    [];
  const repeating: TestCase[] = [];

  for (const testCase of cases) {
    const localValues = mergeValueMaps(
      values,
      normalizeValues(testCase.values)
    );
    if (isSessionCase(testCase) || caseUsesMultiValue(testCase, localValues)) {
      repeating.push(testCase);
      continue;
    }
    const row = zipValueRows(localValues)[0] ?? rows[0] ?? {};
    planned.push({
      testCase,
      vars: rowToVars(row, extraVars),
    });
  }

  const repeatingRows = Math.max(
    1,
    ...repeating.map(
      (testCase) =>
        zipValueRows(mergeValueMaps(values, normalizeValues(testCase.values)))
          .length
    )
  );

  for (let rowIndex = 0; rowIndex < repeatingRows; rowIndex += 1) {
    for (const testCase of repeating) {
      const localRows = zipValueRows(
        mergeValueMaps(values, normalizeValues(testCase.values))
      );
      const row = localRows[rowIndex % localRows.length] ?? rows[0] ?? {};
      const label = rowLabel(row, repeatingRows);
      planned.push({
        testCase: {
          ...testCase,
          name: label ? `${testCase.name} (${label})` : testCase.name,
        },
        vars: rowToVars(row, extraVars),
      });
    }
  }

  return planned;
}

export function credentialsFromValues(
  values: Record<string, string[]>,
  fallback: Credential[]
): Credential[] {
  const emails = values.EMAIL ?? [];
  const passwords = values.PASSWORD ?? [];
  const names = values.NAME ?? [];
  const length = Math.max(emails.length, passwords.length, fallback.length);
  if (length === 0) {
    return fallback;
  }

  return Array.from({ length }, (_, index) => {
    const current = fallback[index] ?? primaryCredential(fallback);
    return {
      email: emails[index] || current.email,
      password: passwords[index] || current.password,
      name: names[index] || current.name || 'Mobitrix User',
    };
  }).filter((item) => item.email || item.password);
}

export function valuesToConfigMap(values: Record<string, string[]>): ValueMap {
  const output: ValueMap = {};
  for (const [key, list] of Object.entries(values)) {
    if (key === 'EMAIL' || key === 'PASSWORD' || key === 'NAME') {
      continue;
    }
    output[key.toLowerCase()] = list.length === 1 ? (list[0] ?? '') : list;
  }
  return output;
}

function rowLabel(row: Record<string, string>, total: number): string {
  if (total <= 1) {
    return '';
  }
  return row.EMAIL || row.SEARCH || row.NAME || Object.values(row)[0] || '';
}

function normalizeKey(key: string): string {
  return key
    .trim()
    .replace(/^MOBITRIX_/i, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toUpperCase();
}

function toStringList(value: unknown): string[] {
  if (typeof value === 'string' || typeof value === 'number') {
    return [String(value)];
  }
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item) => typeof item === 'string' || typeof item === 'number')
    .map((item) => String(item));
}
