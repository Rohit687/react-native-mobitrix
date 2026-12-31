import { detectIds, resolveIds } from '../ids';
import { reviewProject } from '../review';
import path from 'node:path';

const exampleDir = path.resolve(__dirname, '../../example');

test('detects login roles from example testIDs', () => {
  const report = reviewProject(exampleDir);
  const ids = detectIds(report.testIDs);
  expect(ids.loginEmail).toBe('login-email');
  expect(ids.loginPassword).toBe('login-password');
  expect(ids.loginSubmit).toBe('login-submit');
  expect(ids.homeScreen).toBe('home-screen');
});

test('uses developer testIDs over detected aliases', () => {
  const report = reviewProject(exampleDir);
  const ids = resolveIds(report, { loginEmail: 'custom-email' });
  expect(ids.loginEmail).toBe('custom-email');
  expect(ids.loginPassword).toBe('login-password');
});
