import {
  parseCsvTickets,
  parseJsonTickets,
  parseTextTickets,
  ticketToCase,
} from '../jira';
import { reviewProject } from '../review';
import path from 'node:path';

const exampleDir = path.resolve(__dirname, '../../example');

test('reads Jira JSON export tickets', () => {
  const tickets = parseJsonTickets(
    JSON.stringify({
      issues: [
        {
          key: 'APP-12',
          fields: {
            summary: 'User can login and see home-screen',
            description: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ text: 'Tap `login-submit`' }],
                },
              ],
            },
          },
        },
      ],
    })
  );
  expect(tickets[0]?.key).toBe('APP-12');
  expect(tickets[0]?.description).toContain('login-submit');
});

test('reads Jira CSV export tickets', () => {
  const tickets = parseCsvTickets(
    'Issue key,Summary,Description\nAPP-3,Open cart,"Tap `cart-button` and see `cart-screen`"\n'
  );
  expect(tickets).toEqual([
    {
      key: 'APP-3',
      summary: 'Open cart',
      description: 'Tap `cart-button` and see `cart-screen`',
    },
  ]);
});

test('turns a login Jira ticket into Mobitrix steps', () => {
  const report = reviewProject(exampleDir);
  const testCase = ticketToCase(
    {
      key: 'APP-1',
      summary: 'Login with email and password',
      description: 'User can login and see `home-screen`',
    },
    {
      loginEmail: 'login-email',
      loginPassword: 'login-password',
      loginSubmit: 'login-submit',
      homeScreen: 'home-screen',
    },
    report
  );
  expect(testCase.steps.some((step) => step.testID === 'login-submit')).toBe(
    true
  );
  expect(testCase.steps.some((step) => step.testID === 'home-screen')).toBe(
    true
  );
});

test('reads a markdown Jira ticket', () => {
  const tickets = parseTextTickets(
    '# APP-9 Cart checkout\nTap `checkout-button`',
    'ticket.md'
  );
  expect(tickets[0]?.key).toBe('APP-9');
});
