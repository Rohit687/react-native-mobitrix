import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

export function canPrompt(): boolean {
  return Boolean(stdin.isTTY && stdout.isTTY);
}

export async function ask(
  question: string,
  defaultValue?: string
): Promise<string> {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const suffix = defaultValue ? ` [${defaultValue}]` : '';
    const answer = (await rl.question(`${question}${suffix}: `)).trim();
    return answer || defaultValue || '';
  } finally {
    rl.close();
  }
}

export async function askYes(
  question: string,
  defaultValue = false
): Promise<boolean> {
  const hint = defaultValue ? 'Y/n' : 'y/N';
  const answer = (await ask(`${question} [${hint}]`)).toLowerCase();
  if (!answer) {
    return defaultValue;
  }
  return answer === 'y' || answer === 'yes';
}

export async function askSecret(
  question: string,
  defaultValue?: string
): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    return ask(question, defaultValue);
  }

  stdout.write(`${question}${defaultValue ? ' [saved]' : ''}: `);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');

  return new Promise((resolve, reject) => {
    let value = '';

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
    };

    const onData = (chunk: string) => {
      const char = chunk.toString();
      if (char === '\n' || char === '\r' || char === '\u0004') {
        cleanup();
        stdout.write('\n');
        resolve(value.trim() || defaultValue || '');
        return;
      }
      if (char === '\u0003') {
        cleanup();
        stdout.write('\n');
        reject(new Error('Cancelled'));
        return;
      }
      if (char === '\u007f' || char === '\b') {
        value = value.slice(0, -1);
        return;
      }
      if (char >= ' ') {
        value += char;
      }
    };

    stdin.on('data', onData);
  });
}
