import path from 'node:path';
import { loadConfig } from '../config';
import { reviewProject } from '../review';
import { resolveSetup } from '../setup';

const exampleDir = path.resolve(__dirname, '../../example');

test('keeps configured email, password, and testIDs without prompting', async () => {
  const config = loadConfig(exampleDir);
  const resolved = await resolveSetup(config, reviewProject(exampleDir), {
    yes: true,
  });
  expect(resolved.credentials[0]?.email).toBe('demo@mobitrix.app');
  expect(resolved.credentials[0]?.password).toBe('Password123!');
  expect(resolved.credentials).toHaveLength(2);
  expect(resolved.ids.loginEmail).toBe('login-email');
  expect(resolved.values.search).toEqual(['react', 'login']);
});

test('uses CLI email and password when provided', async () => {
  const config = loadConfig(exampleDir);
  const resolved = await resolveSetup(config, reviewProject(exampleDir), {
    yes: true,
    email: 'qa@example.com',
    password: 'Secret123!',
  });
  expect(resolved.credentials[0]?.email).toBe('qa@example.com');
  expect(resolved.credentials[0]?.password).toBe('Secret123!');
  expect(resolved.credentials[1]?.email).toBe('qa@mobitrix.app');
});
