export type SourceFormat =
  'mobitrix' | 'maestro' | 'detox' | 'appium' | 'cucumber' | 'jest' | 'unknown';

export function detectFormat(filePath: string, contents: string): SourceFormat {
  const lower = filePath.toLowerCase();
  const text = contents.toLowerCase();

  if (lower.endsWith('.mobitrix.json')) {
    return 'mobitrix';
  }
  if (
    (lower.endsWith('.yaml') || lower.endsWith('.yml')) &&
    (text.includes('tapon') ||
      text.includes('launchapp') ||
      text.includes('assertvisible'))
  ) {
    return 'maestro';
  }
  if (text.includes('by.id(') || text.includes('element(by.id')) {
    return 'detox';
  }
  if (
    text.includes('~') &&
    (text.includes('driver.') || text.includes('appium') || text.includes('$('))
  ) {
    return 'appium';
  }
  if (
    lower.endsWith('.feature') ||
    text.includes('given ') ||
    text.includes('when ')
  ) {
    return 'cucumber';
  }
  if (
    text.includes('testid') &&
    (text.includes('fireevent') || text.includes('getbytestid'))
  ) {
    return 'jest';
  }
  if (text.includes('"steps"') && text.includes('"action"')) {
    return 'mobitrix';
  }
  return 'unknown';
}
