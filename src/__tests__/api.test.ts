import { fetchLiveOtp, otpRequestFromConfig, runApiStep } from '../api';
import type { MobitrixConfig } from '../types';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('checks API status and saves a JSON field', async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ otp: '654321', ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const vars: Record<string, string> = {
    MOBITRIX_API_BASE: 'https://api.example.app',
  };
  await runApiStep(
    {
      action: 'request',
      method: 'POST',
      url: '${MOBITRIX_API_BASE}/auth/login',
      status: 200,
      text: 'otp',
      save: { MOBITRIX_OTP: 'otp' },
    },
    vars
  );
  expect(vars.MOBITRIX_OTP).toBe('654321');
});

test('builds an OTP lookup from config and reads a nested code', async () => {
  const config = {
    api: {
      baseUrl: 'https://api.example.app',
      otp: { path: '/test/otp?email=${MOBITRIX_EMAIL}' },
    },
  } as MobitrixConfig;
  const step = otpRequestFromConfig(config);
  expect(step?.url).toBe(
    'https://api.example.app/test/otp?email=${MOBITRIX_EMAIL}'
  );
  expect(step?.save?.MOBITRIX_OTP).toBe('otp');

  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ data: { code: '112233' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const vars: Record<string, string> = {
    MOBITRIX_EMAIL: 'demo@mobitrix.app',
  };
  await expect(fetchLiveOtp(config, vars)).resolves.toBe('112233');
  expect(vars.MOBITRIX_OTP).toBe('112233');
});

test('fails when the API status does not match', async () => {
  globalThis.fetch = (async () =>
    new Response('nope', { status: 401 })) as typeof fetch;

  await expect(
    runApiStep(
      {
        action: 'request',
        url: 'https://api.example.app/auth/login',
        status: 200,
      },
      {}
    )
  ).rejects.toThrow(/401/);
});
