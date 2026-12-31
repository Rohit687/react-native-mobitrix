import { interpolate } from './fsutil';
import type { ApiCallConfig, MobitrixConfig, TestStep } from './types';

export async function runApiStep(
  step: TestStep,
  vars: Record<string, string>
): Promise<void> {
  if (!step.url) {
    throw new Error('request requires url');
  }
  const url = interpolate(step.url, vars);
  const method = (step.method ?? 'GET').toUpperCase();
  const body = step.body != null ? interpolate(step.body, vars) : undefined;
  const response = await fetch(url, {
    method,
    headers: body
      ? { 'Content-Type': 'application/json', 'Accept': 'application/json' }
      : { Accept: 'application/json' },
    body: method === 'GET' || method === 'HEAD' ? undefined : body,
  });
  const raw = await response.text();
  const expected = step.status ?? 200;
  if (response.status !== expected) {
    throw new Error(
      `API ${method} ${url} returned ${response.status}, expected ${expected}. Body: ${raw.slice(0, 300)}`
    );
  }
  if (step.text && !raw.includes(interpolate(step.text, vars))) {
    throw new Error(
      `API ${method} ${url} did not contain "${step.text}". Body: ${raw.slice(0, 300)}`
    );
  }
  if (step.save) {
    const parsed = parseJson(raw);
    for (const [name, path] of Object.entries(step.save)) {
      const value =
        readPath(parsed, path) ??
        (/otp/i.test(name)
          ? readLiveOtp(parsed, path) || undefined
          : undefined);
      if (value == null || value === '') {
        throw new Error(`API ${method} ${url} did not return "${path}"`);
      }
      vars[name] = String(value);
      vars[name.toUpperCase()] = String(value);
    }
  }
}

export function requestFromApiCall(
  baseUrl: string,
  call: ApiCallConfig
): TestStep {
  const path = call.path.startsWith('http')
    ? call.path
    : `${trimSlash(baseUrl)}${call.path.startsWith('/') ? call.path : `/${call.path}`}`;
  const body =
    call.body == null
      ? undefined
      : typeof call.body === 'string'
        ? call.body
        : JSON.stringify(call.body);
  return {
    action: 'request',
    method: call.method ?? (body ? 'POST' : 'GET'),
    url: path,
    status: call.status ?? 200,
    body,
    save: call.save,
    text: call.text,
  };
}

export function otpRequestFromConfig(
  config: MobitrixConfig
): TestStep | undefined {
  const baseUrl = config.api?.baseUrl;
  const otp = config.api?.otp;
  if (!baseUrl || !otp?.path) {
    return undefined;
  }
  return requestFromApiCall(baseUrl, {
    method: otp.method ?? 'GET',
    path: otp.path,
    status: otp.status ?? 200,
    body: otp.body,
    text: otp.text,
    save: otp.save ?? { MOBITRIX_OTP: otpField(config) },
  });
}

export function otpField(config: MobitrixConfig): string {
  return (
    config.api?.otp?.save?.MOBITRIX_OTP ?? config.api?.otp?.save?.otp ?? 'otp'
  );
}

export async function fetchLiveOtp(
  config: MobitrixConfig | undefined,
  vars: Record<string, string>
): Promise<string> {
  const step = config ? otpRequestFromConfig(config) : undefined;
  if (!step?.url) {
    return '';
  }
  const url = interpolate(step.url, vars);
  const method = (step.method ?? 'GET').toUpperCase();
  const body = step.body != null ? interpolate(step.body, vars) : undefined;
  const response = await fetch(url, {
    method,
    headers: body
      ? { 'Content-Type': 'application/json', 'Accept': 'application/json' }
      : { Accept: 'application/json' },
    body: method === 'GET' || method === 'HEAD' ? undefined : body,
  });
  const raw = await response.text();
  const expected = step.status ?? 200;
  if (response.status !== expected) {
    throw new Error(
      `OTP lookup ${method} ${url} returned ${response.status}, expected ${expected}. Body: ${raw.slice(0, 300)}`
    );
  }
  const otp = readLiveOtp(parseJson(raw), config ? otpField(config) : 'otp');
  if (!otp) {
    throw new Error(
      `OTP lookup ${method} ${url} did not return a code. Body: ${raw.slice(0, 300)}`
    );
  }
  vars.MOBITRIX_OTP = otp;
  vars.OTP = otp;
  return otp;
}

function readLiveOtp(parsed: unknown, preferred: string): string {
  const paths = [
    preferred,
    'otp',
    'code',
    'otpCode',
    'data.otp',
    'data.code',
    'data.otpCode',
  ];
  for (const path of paths) {
    const value = readPath(parsed, path);
    if (value != null && String(value).trim()) {
      return String(value).trim();
    }
  }
  if (typeof parsed === 'string' && /^\d{4,8}$/.test(parsed.trim())) {
    return parsed.trim();
  }
  return '';
}

function trimSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function readPath(value: unknown, path: string): unknown {
  if (!path) {
    return value;
  }
  return path.split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object') {
      return undefined;
    }
    return (current as Record<string, unknown>)[key];
  }, value);
}
