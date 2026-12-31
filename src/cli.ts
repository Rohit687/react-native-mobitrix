import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config';
import { convertTests } from './convert';
import { ensureDir, writeText } from './fsutil';
import { generateTests, writeGeneratedTests } from './generate';
import { primaryCredential } from './credentials';
import { idsToVars } from './ids';
import { loadNativeTests } from './loadTests';
import { error, info } from './log';
import { formatReviewMarkdown, reviewProject } from './review';
import { runPlatform } from './runner/session';
import { resolveSetup } from './setup';
import type { CaseResult, PlatformName } from './types';

type Flags = {
  command: string;
  app?: string;
  email?: string;
  password?: string;
  name?: string;
  ios: boolean;
  android: boolean;
  skipBuild: boolean;
  yes: boolean;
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
      case 'init':
        return init(flags);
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
    yes: argv.includes('--yes') || argv.includes('-y'),
    help: argv.includes('--help') || argv.includes('-h'),
  };
  flags.app = readFlag(argv, '--app');
  flags.email = readFlag(argv, '--email');
  flags.password = readFlag(argv, '--password');
  flags.name = readFlag(argv, '--name');
  if (!flags.ios && !flags.android && flags.command === 'run') {
    flags.ios = true;
    flags.android = true;
  }
  return flags;
}

function readFlag(argv: string[], name: string): string | undefined {
  const index = argv.findIndex((item) => item === name);
  if (index >= 0) {
    return argv[index + 1];
  }
  return undefined;
}

function printHelp(): void {
  console.log(`mobitrix — React Native end-to-end testing

Usage:
  mobitrix doctor
  mobitrix spec
  mobitrix init [--app <dir>] [--yes]
  mobitrix review [--app <dir>]
  mobitrix generate [--app <dir>] [--yes] [--email <value>] [--password <value>]
  mobitrix convert [--app <dir>]
  mobitrix run [--app <dir>] [--ios] [--android] [--skip-build] [--yes]
               [--email <value>] [--password <value>]

If a testID is set in mobitrix.config.json, Mobitrix uses it.
If a testID is missing, Mobitrix asks for it in the terminal.
Login email and password are read from flags, .env, config, or the terminal.
Any config key in "values" can be a string or an array. Arrays repeat the matching cases.
Use a credentials array to log in with account 1, test the app, log out, then repeat for the next account.

The supported test case format is documented in docs/TEST_CASE_SPEC.md.
Share that file with any AI model to convert existing tests into Mobitrix JSON.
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

async function init(flags: Flags): Promise<number> {
  const config = loadConfig(process.cwd(), flags.app);
  const report = reviewProject(config.appDir);
  await resolveSetup(config, report, {
    email: flags.email,
    password: flags.password,
    name: flags.name,
    yes: flags.yes,
    persist: true,
    askIds: true,
  });
  info(
    'Setup complete. Next: npx mobitrix generate --app . && npx mobitrix run --app .'
  );
  return 0;
}

async function generate(flags: Flags): Promise<number> {
  const loaded = loadConfig(process.cwd(), flags.app);
  const report = reviewProject(loaded.appDir);
  const config = await resolveSetup(loaded, report, {
    email: flags.email,
    password: flags.password,
    name: flags.name,
    yes: flags.yes,
  });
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
  const loaded = loadConfig(process.cwd(), flags.app);
  ensureDir(loaded.outputDir);

  const report = reviewProject(loaded.appDir);
  writeText(
    path.join(loaded.outputDir, 'review.md'),
    formatReviewMarkdown(report, loaded.appDir)
  );
  info('Completed code review');

  const config = await resolveSetup(loaded, report, {
    email: flags.email,
    password: flags.password,
    name: flags.name,
    yes: flags.yes,
  });

  let cases = loadNativeTests(config.testsDir);
  if (cases.length === 0) {
    info('No Mobitrix cases found. Converting existing tests if present.');
    const converted = convertTests(
      config.appDir,
      path.join(config.testsDir, 'converted')
    );
    cases = converted.map((item) => item.testCase);
  }
  if (cases.length === 0) {
    info(
      'No test cases found. Generating Mobitrix cases from the code review.'
    );
    cases = generateTests(config, report);
    writeGeneratedTests(config, cases);
  }

  const primary = primaryCredential(config.credentials);
  const vars = {
    MOBITRIX_EMAIL: primary.email,
    MOBITRIX_PASSWORD: primary.password,
    MOBITRIX_NAME: primary.name,
    MOBITRIX_INVALID_EMAIL: 'not-an-email',
    MOBITRIX_UNKNOWN_EMAIL: 'unknown.user@example.com',
    MOBITRIX_WRONG_PASSWORD: `${primary.password || 'password'}-wrong`,
    ...idsToVars(config.ids),
  };
  if (config.credentials.length > 0) {
    info(
      `Using ${config.credentials.length} login account(s): ${config.credentials
        .map((item) => item.email)
        .join(', ')}`
    );
  }
  const valueKeys = Object.keys(config.values);
  if (valueKeys.length > 0) {
    info(`Using extra value key(s): ${valueKeys.join(', ')}`);
  }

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
