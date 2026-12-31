import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config';
import {
  findCapabilityGaps,
  formatGapJson,
  formatGapMarkdown,
  sanitizeGapReport,
} from './gaps';
import { convertTests } from './convert';
import { ensureDir, writeText } from './fsutil';
import { generateTests, writeGeneratedTests } from './generate';
import { primaryCredential } from './credentials';
import { idsToVars } from './ids';
import { loadNativeTests } from './loadTests';
import { error, info } from './log';
import { formatReviewMarkdown, reviewProject } from './review';
import { androidDevices } from './runner/android';
import { listIosPhysicalDevices, listIosSimulators } from './runner/ios';
import { runPlatform } from './runner/session';
import { convertJiraTickets } from './jira';
import { fatalIssue, writeIssueReports } from './issues';
import { resolveSetup } from './setup';
import type { CaseResult, PlatformName, RunTarget } from './types';

type Flags = {
  command: string;
  app?: string;
  email?: string;
  password?: string;
  name?: string;
  udid?: string;
  serial?: string;
  jiraProject?: string;
  ios: boolean;
  android: boolean;
  skipBuild: boolean;
  device: boolean;
  simulator: boolean;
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
        return await doctor();
      case 'init':
        return await init(flags);
      case 'review':
        return review(flags);
      case 'gaps':
        return gaps(flags);
      case 'generate':
        return await generate(flags);
      case 'convert':
        return await convert(flags);
      case 'jira':
        return await jira(flags);
      case 'run':
        return await run(flags);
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
    device: argv.includes('--device'),
    simulator: argv.includes('--simulator'),
    yes: argv.includes('--yes') || argv.includes('-y'),
    help: argv.includes('--help') || argv.includes('-h'),
  };
  flags.app = readFlag(argv, '--app');
  flags.email = readFlag(argv, '--email');
  flags.password = readFlag(argv, '--password');
  flags.name = readFlag(argv, '--name');
  flags.udid = readFlag(argv, '--udid');
  flags.serial = readFlag(argv, '--serial');
  flags.jiraProject = readFlag(argv, '--jira-project');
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
  mobitrix gaps [--app <dir>]
  mobitrix generate [--app <dir>] [--yes] [--email <value>] [--password <value>]
  mobitrix convert [--app <dir>]
  mobitrix jira [--app <dir>] [--jira-project <key>]
  mobitrix run [--app <dir>] [--ios] [--android] [--skip-build] [--yes]
               [--device] [--simulator] [--udid <id>] [--serial <id>]
               [--email <value>] [--password <value>]

If a testID is set in mobitrix.config.json, Mobitrix uses it.
If a testID is missing, Mobitrix asks for it in the terminal.
Login email and password are read from flags, .env, config, or the terminal.
OTP is fetched live from api.otp in mobitrix.config.json. Do not store a fixed OTP.
Any config key in "values" can be a string or an array. Arrays repeat the matching cases.
Use a credentials array to log in with account 1, test the app, log out, then repeat for the next account.
If a phone is connected, Mobitrix runs on that physical device. Use --simulator to force a simulator or emulator, or --device to require a physical phone.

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
  try {
    const phones = await listIosPhysicalDevices();
    const simulators = await listIosSimulators();
    info(
      phones.length > 0
        ? `iOS devices: ${phones.map((device) => `${device.name} (${device.udid})`).join(', ')}`
        : 'iOS devices: none connected'
    );
    const booted = simulators.filter((device) => device.state === 'Booted');
    info(
      booted.length > 0
        ? `iOS simulators booted: ${booted.map((device) => device.name).join(', ')}`
        : 'iOS simulators booted: none'
    );
  } catch (err) {
    info(
      `iOS devices: unavailable (${err instanceof Error ? err.message : String(err)})`
    );
  }
  try {
    const devices = await androidDevices();
    info(
      devices.length > 0
        ? `Android devices: ${devices.map((device) => `${device.serial} [${device.kind}]`).join(', ')}`
        : 'Android devices: none connected'
    );
  } catch (err) {
    info(
      `Android devices: unavailable (${err instanceof Error ? err.message : String(err)})`
    );
  }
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
  writeGapReport(config.appDir, config.outputDir);
  return report.findings.some((finding) => finding.level === 'error') ? 1 : 0;
}

function gaps(flags: Flags): number {
  const config = loadConfig(process.cwd(), flags.app);
  const report = writeGapReport(config.appDir, config.outputDir);
  if (report.gaps.length === 0) {
    info('No unsupported standard components or handling were found.');
    return 0;
  }
  info(
    `Found ${report.gaps.length} capability gap(s). Recorded in ${path.join(config.outputDir, 'gaps.md')}. Ask a developer or team member to share that file. To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.`
  );
  for (const gap of report.gaps) {
    info(`${gap.level}: ${gap.name} — ${gap.reason}`);
  }
  return 0;
}

function writeGapReport(appDir: string, outputDir: string) {
  ensureDir(outputDir);
  const report = findCapabilityGaps(appDir);
  writeText(
    path.join(outputDir, 'gaps.md'),
    formatGapMarkdown(sanitizeGapReport(report))
  );
  writeText(path.join(outputDir, 'gaps.json'), formatGapJson(report));
  info(`Wrote ${path.join(outputDir, 'gaps.md')}`);
  return report;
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

async function convert(flags: Flags): Promise<number> {
  const config = loadConfig(process.cwd(), flags.app);
  const outputDir = path.join(config.testsDir, 'converted');
  const results = convertTests(config.appDir, outputDir);
  info(`Converted ${results.length} file(s) into ${outputDir}`);
  const jiraResult = await convertJiraTickets(config, {
    project: flags.jiraProject,
  });
  if (jiraResult.tickets.length > 0) {
    info(
      `Converted ${jiraResult.tickets.length} Jira ticket(s) into E2E cases`
    );
  }
  return 0;
}

async function jira(flags: Flags): Promise<number> {
  const config = loadConfig(process.cwd(), flags.app);
  const result = await convertJiraTickets(config, {
    project: flags.jiraProject,
  });
  if (result.tickets.length === 0) {
    info(
      'No Jira tickets found. Put a Jira JSON or CSV export in the jira/ folder, or set JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, and JIRA_PROJECT.'
    );
    return 1;
  }
  info(
    `Converted ${result.tickets.length} Jira ticket(s) into ${result.files.length} test case(s)`
  );
  info(`Updated ${result.configPath}`);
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
  const gapReport = writeGapReport(loaded.appDir, loaded.outputDir);
  if (gapReport.gaps.length > 0) {
    info(
      `Found ${gapReport.gaps.length} standard component or handling gap(s). Recorded in ${path.join(loaded.outputDir, 'gaps.md')}. Ask a developer or team member to share that file. To fill remaining gaps, do not share tokens or private keys with us. Further than that, we will not restrict.`
    );
  }

  const config = await resolveSetup(loaded, report, {
    email: flags.email,
    password: flags.password,
    name: flags.name,
    yes: flags.yes,
  });

  const jiraResult = await convertJiraTickets(config, {
    project: flags.jiraProject,
  }).catch((err: unknown) => {
    info(
      `Jira conversion skipped: ${err instanceof Error ? err.message : String(err)}`
    );
    return { tickets: [], files: [], configPath: '' };
  });
  if (jiraResult.tickets.length > 0) {
    info(
      `Converted ${jiraResult.tickets.length} Jira ticket(s) into E2E cases`
    );
  }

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
    MOBITRIX_OTP: '',
    MOBITRIX_WRONG_OTP: '000000',
    MOBITRIX_PHONE:
      process.env.MOBITRIX_PHONE ||
      (Array.isArray(config.values.phone)
        ? config.values.phone[0]
        : config.values.phone) ||
      '',
    MOBITRIX_API_BASE:
      config.api?.baseUrl ?? process.env.MOBITRIX_API_BASE ?? '',
    ...idsToVars(config.ids),
  };
  if (config.ids.otpInput && !config.api?.otp?.path) {
    info(
      'OTP is read live during the test. Add api.baseUrl and api.otp.path in mobitrix.config.json, or enter the code that just arrived when asked.'
    );
  }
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

  if (flags.device && flags.simulator) {
    throw new Error('Use either --device or --simulator, not both.');
  }
  const target: RunTarget = flags.device
    ? 'device'
    : flags.simulator
      ? 'simulator'
      : 'auto';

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
        target,
        udid: flags.udid,
        serial: flags.serial,
      }))
    );
  }

  writeText(
    path.join(config.outputDir, 'results.json'),
    `${JSON.stringify(results, null, 2)}\n`
  );
  const issues = results.flatMap((result) => result.issues ?? []);
  const issueFiles = writeIssueReports(config.outputDir, issues);
  const failed = results.filter((result) => !result.ok);
  info(
    `Finished ${results.length} run(s): ${results.length - failed.length} passed, ${failed.length} failed`
  );
  for (const failure of failed) {
    error(`${failure.platform} / ${failure.name}: ${failure.error}`);
  }
  if (issues.length > 0) {
    info(
      `Recorded ${issues.length} runtime issue(s) in ${issueFiles.markdownPath}`
    );
    for (const issue of issues) {
      info(
        `${issue.platform} / ${issue.caseName} / step ${issue.stepIndex} / ${issue.screen}: ${issue.kind} — ${issue.message}`
      );
    }
  } else {
    info(`No runtime issues recorded. Wrote ${issueFiles.markdownPath}`);
  }
  const fatal = issues.some((issue) => fatalIssue(issue.kind));
  return failed.length > 0 || fatal ? 1 : 0;
}
