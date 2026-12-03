import type { User, UniversityRequest } from './types';

/**
 * Everything the UI needs from persistence. v0.1 ships LocalStore (this browser only);
 * v0.2 can drop in a SupabaseStore with the same interface without touching UI code.
 */
export interface DataStore {
  getSessionUser(): Promise<User | null>;
  signUp(username: string, password: string, init?: Partial<User>): Promise<User>;
  logIn(username: string, password: string): Promise<User>;
  logOut(): Promise<void>;
  saveUser(user: User): Promise<void>;
  isUsernameTaken(username: string): Promise<boolean>;
  recordUniversityRequest(userId: string, req: UniversityRequest): Promise<void>;
  listUniversityRequests(): Promise<(UniversityRequest & { userId: string })[]>;
}

export class StoreError extends Error {}

const KEY_USERS = 'cspathway.users';
const KEY_SESSION = 'cspathway.session';
const KEY_REQUESTS = 'cspathway.universityRequests';

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const norm = (u: string) => u.trim().toLowerCase();
const uid = () =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2);

export const DEFAULT_DASHBOARD = { order: [] as string[], hidden: [] as string[] };

export function blankUser(username: string, passwordHash: string): User {
  return {
    id: uid(),
    username: username.trim(),
    passwordHash,
    displayName: '',
    university: '',
    programId: '',
    currentTerm: null,
    history: [],
    current: [],
    plan: [],
    schedule: [],
    theme: { palette: 'midnight', mode: 'dark' },
    dashboard: { order: [], hidden: [] },
    onboarding: { done: false, step: 0 },
    createdAt: new Date().toISOString(),
  };
}

export class LocalStore implements DataStore {
  private read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
  private write(key: string, value: unknown) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  private users(): Record<string, User> {
    return this.read<Record<string, User>>(KEY_USERS, {});
  }

  async getSessionUser() {
    const id = this.read<string | null>(KEY_SESSION, null);
    if (!id) return null;
    return Object.values(this.users()).find((u) => u.id === id) ?? null;
  }

  async isUsernameTaken(username: string) {
    return !!this.users()[norm(username)];
  }

  async signUp(username: string, password: string, init: Partial<User> = {}) {
    if (!username.trim() || !password) throw new StoreError('Enter a username and a password.');
    const users = this.users();
    if (users[norm(username)]) throw new StoreError('That username is taken in this browser.');
    const user: User = { ...blankUser(username, await sha256(password)), ...init };
    users[norm(username)] = user;
    this.write(KEY_USERS, users);
    this.write(KEY_SESSION, user.id);
    return user;
  }

  async logIn(username: string, password: string) {
    const user = this.users()[norm(username)];
    if (!user || user.passwordHash !== (await sha256(password)))
      throw new StoreError('Username or password is wrong.');
    this.write(KEY_SESSION, user.id);
    return user;
  }

  async logOut() {
    localStorage.removeItem(KEY_SESSION);
  }

  async saveUser(user: User) {
    const users = this.users();
    users[norm(user.username)] = user;
    this.write(KEY_USERS, users);
  }

  async recordUniversityRequest(userId: string, req: UniversityRequest) {
    const list = this.read<(UniversityRequest & { userId: string })[]>(KEY_REQUESTS, []);
    if (list.some((r) => r.userId === userId)) throw new StoreError('You already sent a request.');
    list.push({ ...req, userId });
    this.write(KEY_REQUESTS, list);
  }

  async listUniversityRequests() {
    return this.read<(UniversityRequest & { userId: string })[]>(KEY_REQUESTS, []);
  }
}

export const store: DataStore = new LocalStore();
