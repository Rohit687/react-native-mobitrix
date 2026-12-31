import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config';
import { convertTests } from './convert';
import { ensureDir, writeText } from './fsutil';
import { generateTests, writeGeneratedTests } from './generate';
import { loadNativeTests } from './loadTests';
import { error, info } from './log';
import { formatReviewMarkdown, reviewProject } from './review';
import { runPlatform } from './runner/session';
import type { CaseResult, PlatformName } from './types';

type Flags = {
  command: string;
  app?: string;
  ios: boolean;
  android: boolean;
  skipBuild: boolean;
  help: boolean;
};

export async function main(argv: string[]): Promise<number> {
  const flags = parseFlags(argv);
  if (flags.help || flags.command === 'help') {
    printHelp();
    return 0;
  }

  try {
    switch (flags.command) {
      case 'spec':
        return printSpec();
      case 'doctor':
        return doctor();
      case 'review':
        return review(flags);
      case 'generate':
        return generate(flags);
      case 'convert':
        return convert(flags);
      case 'run':
        return run(flags);
      default:
        printHelp();
        return 1;
    }
  } catch (err) {
    error(err instanceof Error ? err.message : String(err));
    return 1;
  }
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = {
    command: argv[0] && !argv[0].startsWith('-') ? argv[0] : 'help',
    ios: argv.includes('--ios'),
    android: argv.includes('--android'),
    skipBuild: argv.includes('--skip-build'),
    help: argv.includes('--help') || argv.includes('-h'),
  };
  const appIndex = argv.findIndex((item) => item === '--app');
  if (appIndex >= 0) {
    flags.app = argv[appIndex + 1];
  }
  if (!flags.ios && !flags.android && flags.command === 'run') {
    flags.ios = true;
    flags.android = true;
  }
  return flags;
}

function printHelp(): void {
  console.log(`testrix — React Native end-to-end testing

Usage:
  testrix doctor
  testrix spec
  testrix review [--app <dir>]
  testrix generate [--app <dir>]
  testrix convert [--app <dir>]
  testrix run [--app <dir>] [--ios] [--android] [--skip-build]

The supported test case format is documented in docs/TEST_CASE_SPEC.md.
Share that file with any AI model to convert existing tests into Testrix JSON.
`);
}

function printSpec(): number {
  const spec = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../docs/TEST_CASE_SPEC.md'
  );
  info(spec);
  return 0;
}

async function doctor(): Promise<number> {
  info(`Node ${process.version}`);
  info(`cwd ${process.cwd()}`);
  return 0;
}

function review(flags: Flags): number {
  const config = loadConfig(process.cwd(), flags.app);
  const report = reviewProject(config.appDir);
  ensureDir(config.outputDir);
  const out = path.join(config.outputDir, 'review.md');
  writeText(out, formatReviewMarkdown(report, config.appDir));
  info(`Wrote ${out}`);
  for (const finding of report.findings) {
    info(`${finding.level}: ${finding.message}`);
  }
  return report.findings.some((finding) => finding.level === 'error') ? 1 : 0;
}

function generate(flags: Flags): number {
  const config = loadConfig(process.cwd(), flags.app);
  const report = reviewProject(config.appDir);
  const cases = generateTests(config, report);
  const files = writeGeneratedTests(config, cases);
  info(`Generated ${files.length} test case(s) in ${config.testsDir}`);
  return 0;
}

function convert(flags: Flags): number {
  const config = loadConfig(process.cwd(), flags.app);
  const outputDir = path.join(config.testsDir, 'converted');
  const results = convertTests(config.appDir, outputDir);
  info(`Converted ${results.length} file(s) into ${outputDir}`);
  return 0;
}

async function run(flags: Flags): Promise<number> {
  const config = loadConfig(process.cwd(), flags.app);
  ensureDir(config.outputDir);

  const report = reviewProject(config.appDir);
  writeText(
    path.join(config.outputDir, 'review.md'),
    formatReviewMarkdown(report, config.appDir)
  );
  info('Completed code review');

  let cases = loadNativeTests(config.testsDir);
  if (cases.length === 0) {
    info('No Testrix cases found. Converting existing tests if present.');
    const converted = convertTests(
      config.appDir,
      path.join(config.testsDir, 'converted')
    );
    cases = converted.map((item) => item.testCase);
  }
  if (cases.length === 0) {
    info('No test cases found. Generating Testrix cases from the code review.');
    cases = generateTests(config, report);
    writeGeneratedTests(config, cases);
  }

  const vars = {
    TESTRIX_EMAIL: config.credentials.email,
    TESTRIX_PASSWORD: config.credentials.password,
    TESTRIX_NAME: config.credentials.name,
  };

  const platforms: PlatformName[] = [];
  if (flags.ios) {
    platforms.push('ios');
  }
  if (flags.android) {
    platforms.push('android');
  }

  const results: CaseResult[] = [];
  for (const platform of platforms) {
    const platformCases = cases.filter(
      (testCase) => !testCase.platforms || testCase.platforms.includes(platform)
    );
    results.push(
      ...(await runPlatform({
        platform,
        config,
        cases: platformCases,
        vars,
        skipBuild: flags.skipBuild,
      }))
    );
  }

  writeText(
    path.join(config.outputDir, 'results.json'),
    `${JSON.stringify(results, null, 2)}\n`
  );
  const failed = results.filter((result) => !result.ok);
  info(
    `Finished ${results.length} run(s): ${results.length - failed.length} passed, ${failed.length} failed`
  );
  for (const failure of failed) {
    error(`${failure.platform} / ${failure.name}: ${failure.error}`);
  }
  return failed.length > 0 ? 1 : 0;
}
