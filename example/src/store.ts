import {
  DEMO_EMAIL,
  DEMO_PASSWORD,
  QA_EMAIL,
  QA_PASSWORD,
  type User,
} from './data';

const users: User[] = [
  {
    name: 'Mobitrix Demo',
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    bio: 'Demo account for end-to-end tests.',
  },
  {
    name: 'Mobitrix QA',
    email: QA_EMAIL,
    password: QA_PASSWORD,
    bio: 'Second demo account for multi-login tests.',
  },
];

let current: User | null = null;

export function login(email: string, password: string): User | null {
  const match = users.find(
    (user) =>
      user.email.toLowerCase() === email.trim().toLowerCase() &&
      user.password === password
  );
  current = match ?? null;
  return current;
}

export function register(
  user: User
): { ok: true } | { ok: false; error: string } {
  if (
    users.some((item) => item.email.toLowerCase() === user.email.toLowerCase())
  ) {
    return { ok: false, error: 'Email already registered' };
  }
  users.push(user);
  current = user;
  return { ok: true };
}

export function logout(): void {
  current = null;
}

export function getCurrentUser(): User | null {
  return current;
}

export function updateProfile(
  patch: Partial<Pick<User, 'name' | 'bio'>>
): void {
  if (!current) {
    return;
  }
  current = { ...current, ...patch };
  const index = users.findIndex((user) => user.email === current?.email);
  if (index >= 0 && current) {
    users[index] = current;
  }
}
