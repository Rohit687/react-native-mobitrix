import { spawn, type ChildProcess } from 'node:child_process';

export type RunOptions = {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  input?: string;
};

export function runCommand(
  command: string,
  args: string[],
  options: RunOptions = {}
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timer =
      options.timeoutMs != null
        ? setTimeout(() => {
            child.kill('SIGTERM');
            reject(new Error(`${command} ${args.join(' ')} timed out`));
          }, options.timeoutMs)
        : undefined;

    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (err) => {
      if (timer) {
        clearTimeout(timer);
      }
      reject(err);
    });
    child.on('close', (code) => {
      if (timer) {
        clearTimeout(timer);
      }
      resolve({ code: code ?? 1, stdout, stderr });
    });

    if (options.input) {
      child.stdin.write(options.input);
    }
    child.stdin.end();
  });
}

export function runBinary(
  command: string,
  args: string[],
  options: RunOptions = {}
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const chunks: Buffer[] = [];
    let stderr = '';
    const timer =
      options.timeoutMs != null
        ? setTimeout(() => {
            child.kill('SIGTERM');
            reject(new Error(`${command} ${args.join(' ')} timed out`));
          }, options.timeoutMs)
        : undefined;

    child.stdout.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (err) => {
      if (timer) {
        clearTimeout(timer);
      }
      reject(err);
    });
    child.on('close', (code) => {
      if (timer) {
        clearTimeout(timer);
      }
      if ((code ?? 1) !== 0) {
        reject(
          new Error(
            `${command} ${args.join(' ')} failed (${code ?? 1})\n${stderr}`
          )
        );
        return;
      }
      resolve(Buffer.concat(chunks));
    });
  });
}

export function spawnBackground(
  command: string,
  args: string[],
  options: RunOptions = {}
): ChildProcess {
  const child = spawn(command, args, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdio: 'ignore',
    detached: true,
  });
  child.unref();
  return child;
}

export async function runOrThrow(
  command: string,
  args: string[],
  options: RunOptions = {}
): Promise<string> {
  const result = await runCommand(command, args, options);
  if (result.code !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed (${result.code})\n${result.stderr || result.stdout}`
    );
  }
  return result.stdout;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs: number,
  intervalMs = 500
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await check()) {
      return;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out after ${timeoutMs}ms`);
}
