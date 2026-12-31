export const DEMO_EMAIL = 'demo@mobitrix.app';
export const DEMO_PASSWORD = 'Password123!';
export const QA_EMAIL = 'qa@mobitrix.app';
export const QA_PASSWORD = 'Password123!';

export type User = {
  name: string;
  email: string;
  password: string;
  bio: string;
};

export const FEED = Array.from({ length: 24 }, (_, index) => ({
  id: `item-${index + 1}`,
  title: `Feed item ${index + 1}`,
  body: `Scrollable story ${index + 1} used by Mobitrix end-to-end tests.`,
}));

export const SEARCHABLE = [
  'React Native',
  'Mobitrix runner',
  'iOS simulator',
  'Android emulator',
  'testID selectors',
  'Login flow',
  'Register flow',
  'Bottom tabs',
];
