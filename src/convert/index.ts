import path from 'node:path';
import { detectFormat } from './detect';
import { listFiles, readText, writeText } from '../fsutil';
import { parseTestCase, serializeTestCase } from '../parse';
import type { ConvertResult, TestCase, TestStep } from '../types';

export function convertTests(
  inputDir: string,
  outputDir: string
): ConvertResult[] {
  const files = listFiles(inputDir, [
    '.json',
    '.yaml',
    '.yml',
    '.js',
    '.ts',
    '.tsx',
    '.feature',
  ]);
  const results: ConvertResult[] = [];

  for (const file of files) {
    const contents = readText(file);
    const format = detectFormat(file, contents);
    if (format === 'unknown') {
      continue;
    }
    const testCase =
      format === 'mobitrix'
        ? parseTestCase(JSON.parse(contents), file)
        : convertByFormat(format, contents, path.basename(file));
    const output = path.join(
      outputDir,
      `${path.basename(file).replace(/\.[^.]+$/, '')}.mobitrix.json`
    );
    writeText(output, serializeTestCase(testCase));
    results.push({ source: file, format, output, testCase });
  }

  return results;
}

export function convertByFormat(
  format: string,
  contents: string,
  name: string
): TestCase {
  switch (format) {
    case 'maestro':
      return fromMaestro(contents, name);
    case 'detox':
      return fromDetox(contents, name);
    case 'appium':
      return fromAppium(contents, name);
    case 'cucumber':
      return fromCucumber(contents, name);
    case 'jest':
      return fromJest(contents, name);
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

function fromMaestro(contents: string, name: string): TestCase {
  const steps: TestStep[] = [];
  const lines = contents.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]?.trim() ?? '';
    if (line.startsWith('- launchApp')) {
      steps.push({ action: 'launch' });
    } else if (line.startsWith('- tapOn')) {
      const id = readNearbyId(lines, i);
      if (id) {
        steps.push({ action: 'tap', testID: id });
      }
    } else if (line.startsWith('- inputText')) {
      const text = line
        .split(':')
        .slice(1)
        .join(':')
        .trim()
        .replace(/^['"]|['"]$/g, '');
      const lastTap = [...steps].reverse().find((step) => step.testID);
      steps.push({ action: 'type', testID: lastTap?.testID, text });
    } else if (line.startsWith('- scroll')) {
      steps.push({ action: 'scroll', direction: 'down' });
    } else if (line.startsWith('- hideKeyboard')) {
      steps.push({ action: 'hideKeyboard' });
    } else if (line.startsWith('- back')) {
      steps.push({ action: 'back' });
    } else if (line.startsWith('- assertVisible')) {
      const id = readNearbyId(lines, i);
      if (id) {
        steps.push({ action: 'expectVisible', testID: id });
      }
    } else if (line.startsWith('- assertNotVisible')) {
      const id = readNearbyId(lines, i);
      if (id) {
        steps.push({ action: 'expectNotVisible', testID: id });
      }
    }
  }
  return namedCase(name, steps);
}

function fromDetox(contents: string, name: string): TestCase {
  const steps: TestStep[] = [];
  if (/launchApp|device\.launch/.test(contents)) {
    steps.push({ action: 'launch' });
  }
  const callRe =
    /element\(by\.id\(['"]([^'"]+)['"]\)\)\.(tap|typeText|replaceText|clearText|scroll|toBeVisible|not\.toBeVisible)\((?:['"]([^'"]*)['"])?/g;
  for (const match of contents.matchAll(callRe)) {
    const testID = match[1];
    const method = match[2];
    const text = match[3];
    if (!testID || !method) {
      continue;
    }
    if (method === 'tap') {
      steps.push({ action: 'tap', testID });
    } else if (method === 'typeText' || method === 'replaceText') {
      steps.push({ action: 'type', testID, text: text ?? '' });
    } else if (method === 'clearText') {
      steps.push({ action: 'clear', testID });
    } else if (method === 'scroll') {
      steps.push({ action: 'scroll', testID, direction: 'down' });
    } else if (method === 'toBeVisible') {
      steps.push({ action: 'expectVisible', testID });
    } else if (method === 'not.toBeVisible') {
      steps.push({ action: 'expectNotVisible', testID });
    }
  }
  return namedCase(name, steps);
}

function fromAppium(contents: string, name: string): TestCase {
  const steps: TestStep[] = [{ action: 'launch' }];
  const idRe = /[~'"]([A-Za-z0-9_.:-]+)['"]/g;
  const lines = contents.split(/\r?\n/);
  for (const line of lines) {
    const ids = [...line.matchAll(idRe)]
      .map((match) => match[1])
      .filter(Boolean);
    const testID = ids.find((id) => id && !id.startsWith('http'));
    if (!testID) {
      continue;
    }
    if (/click|tap/i.test(line)) {
      steps.push({ action: 'tap', testID });
    } else if (/setValue|sendKeys|type/i.test(line)) {
      const textMatch = line.match(/['"]([^'"]+)['"]\s*\)?\s*;?\s*$/);
      steps.push({ action: 'type', testID, text: textMatch?.[1] ?? '' });
    } else if (/isDisplayed|waitFor/i.test(line)) {
      steps.push({ action: 'expectVisible', testID });
    }
  }
  return namedCase(name, steps);
}

function fromCucumber(contents: string, name: string): TestCase {
  const steps: TestStep[] = [];
  for (const raw of contents.split(/\r?\n/)) {
    const line = raw.trim();
    const tap = line.match(/tap(?:s| on)?\s+["']?([A-Za-z0-9_.:-]+)["']?/i);
    const type = line.match(
      /(?:type|enter|fill)\s+["']([^"']+)["']\s+(?:in|into)\s+["']?([A-Za-z0-9_.:-]+)["']?/i
    );
    const visible = line.match(/see\s+["']?([A-Za-z0-9_.:-]+)["']?/i);
    if (/launch|open the app/i.test(line)) {
      steps.push({ action: 'launch' });
    } else if (type?.[1] && type[2]) {
      steps.push({ action: 'type', testID: type[2], text: type[1] });
    } else if (tap?.[1]) {
      steps.push({ action: 'tap', testID: tap[1] });
    } else if (visible?.[1]) {
      steps.push({ action: 'expectVisible', testID: visible[1] });
    } else if (/scroll/i.test(line)) {
      steps.push({ action: 'scroll', direction: 'down' });
    }
  }
  return namedCase(name, steps);
}

function fromJest(contents: string, name: string): TestCase {
  const steps: TestStep[] = [{ action: 'launch' }];
  const pressRe = /getByTestId\(['"]([^'"]+)['"]\)/g;
  const changeRe =
    /(?:changeText|fireEvent\.changeText)\([^,]*getByTestId\(['"]([^'"]+)['"]\)[^,]*,\s*['"]([^'"]+)['"]/g;
  for (const match of contents.matchAll(changeRe)) {
    if (match[1]) {
      steps.push({ action: 'type', testID: match[1], text: match[2] ?? '' });
    }
  }
  for (const match of contents.matchAll(pressRe)) {
    const testID = match[1];
    if (!testID) {
      continue;
    }
    if (contents.includes(`press`) || contents.includes('fireEvent')) {
      steps.push({ action: 'tap', testID });
    } else {
      steps.push({ action: 'expectVisible', testID });
    }
  }
  return namedCase(name, uniqueSteps(steps));
}

function readNearbyId(lines: string[], index: number): string | undefined {
  const window = `${lines[index] ?? ''}\n${lines[index + 1] ?? ''}\n${lines[index + 2] ?? ''}`;
  const match = window.match(/id:\s*['"]?([A-Za-z0-9_.:-]+)['"]?/);
  return match?.[1];
}

function namedCase(name: string, steps: TestStep[]): TestCase {
  const cleaned = steps.filter((step) => step.action !== 'type' || step.testID);
  if (cleaned.length === 0) {
    cleaned.push({ action: 'launch' });
  }
  return {
    name: name.replace(/\.[^.]+$/, ''),
    steps: cleaned,
  };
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
