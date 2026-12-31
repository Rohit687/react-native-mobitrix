import path from 'node:path';
import { generateTests } from '../generate';
import { reviewProject } from '../review';
import { loadConfig } from '../config';

const exampleDir = path.resolve(__dirname, '../../example');

test('reviews the example app and finds auth testIDs', () => {
  const report = reviewProject(exampleDir);
  expect(report.hasLogin).toBe(true);
  expect(report.hasRegister).toBe(true);
  expect(report.testIDs).toEqual(
    expect.arrayContaining(['login-email', 'login-submit'])
  );
});

test('generates login and scroll cases from the example app', () => {
  const config = loadConfig(exampleDir);
  const cases = generateTests(config, reviewProject(exampleDir));
  expect(cases.some((item) => item.name.includes('Login with email'))).toBe(
    true
  );
  expect(cases.some((item) => item.name.includes('wrong password'))).toBe(true);
  expect(cases.some((item) => item.name.includes('Scroll'))).toBe(true);
});
