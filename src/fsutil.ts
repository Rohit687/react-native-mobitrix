import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  'lib',
  'dist',
  'build',
  'Pods',
  '.git',
  '.yarn',
  'vendor',
  'coverage',
  'android',
  'ios',
]);

export function exists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

export function readText(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8');
}

export function writeText(filePath: string, contents: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

export function writeBinary(filePath: string, contents: Buffer): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

export function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function listFiles(
  root: string,
  extensions: string[],
  extraSkip: string[] = []
): string[] {
  const skip = new Set([...SKIP_DIRS, ...extraSkip]);
  const found: string[] = [];

  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) {
      return;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skip.has(entry.name) && !entry.name.startsWith('.')) {
          walk(full);
        }
        continue;
      }
      if (extensions.some((ext) => entry.name.endsWith(ext))) {
        found.push(full);
      }
    }
  };

  walk(root);
  return found.sort();
}

export function loadEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const values: Record<string, string> = {};
  for (const rawLine of readText(filePath).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq === -1) {
      continue;
    }
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

export function interpolate(
  value: string,
  vars: Record<string, string>
): string {
  return value.replace(/\$\{([A-Za-z0-9_]+)\}/g, (_, name: string) => {
    return (
      vars[name] ??
      vars[name.toUpperCase()] ??
      vars[`MOBITRIX_${name.toUpperCase()}`] ??
      process.env[name] ??
      ''
    );
  });
}
