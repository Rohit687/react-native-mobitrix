import fs from 'node:fs';
import path from 'node:path';
import { convertTests } from './convert';
import { exists, listFiles, readText } from './fsutil';
import { parseTestCase } from './parse';
import type { TestCase } from './types';

export function loadNativeTests(testsDir: string): TestCase[] {
  if (!exists(testsDir)) {
    return [];
  }
  return fs
    .readdirSync(testsDir)
    .filter((name) => name.endsWith('.mobitrix.json'))
    .sort()
    .map((name) => {
      const file = path.join(testsDir, name);
      return parseTestCase(JSON.parse(readText(file)), file);
    });
}

export function findForeignTests(appDir: string): string[] {
  return listFiles(appDir, [
    '.yaml',
    '.yml',
    '.js',
    '.ts',
    '.tsx',
    '.feature',
    '.json',
  ]).filter((file) => {
    const base = path.basename(file);
    if (base.endsWith('.mobitrix.json') || base === 'mobitrix.config.json') {
      return false;
    }
    return (
      file.includes(`${path.sep}e2e${path.sep}`) ||
      file.includes(`${path.sep}tests${path.sep}`) ||
      base.includes('e2e') ||
      base.endsWith('.feature') ||
      base.endsWith('.yaml') ||
      base.endsWith('.yml')
    );
  });
}

export function convertForeignTests(appDir: string, outputDir: string) {
  return convertTests(appDir, outputDir);
}
