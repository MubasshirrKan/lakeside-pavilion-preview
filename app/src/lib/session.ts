// Session: current user id + role, persisted to localStorage.
// Feature agents can replace the internals; keep the public shape stable.

import { useCallback, useSyncExternalStore } from 'react';
import type { AdminRole, ID, UserRole } from '@/data/types';
import { signIn as dataSignIn, logout as dataLogout } from '@/data/actions/auth';

export interface Session {
  userId: ID;
  role: UserRole;
  adminRole?: AdminRole;
  name?: string;
  signedInAt: string;
}

const STORAGE_KEY = 'lp.session.v1';

/** Deterministic ids used until real auth is wired in. The data agent's seed should include users with these ids. */
export const DEV_USERS: Record<UserRole, { userId: ID; name: string; adminRole?: AdminRole }> = {
  investor: { userId: 'u-rahim', name: 'Rahim Uddin' },
  owner: { userId: 'u-nasrin', name: 'Nasrin Akter' },
  admin: { userId: 'a-super', name: 'Farhana Karim', adminRole: 'super_admin' },
};

/** Seeded staff accounts (src/data/seed.ts buildStaff) for the login staff picker and the console role switcher. */
export const STAFF_ACCOUNTS: { userId: ID; name: string; adminRole: AdminRole }[] = [
  { userId: 'a-super', name: 'Farhana Karim', adminRole: 'super_admin' },
  { userId: 'a-compliance', name: 'Tanvir Hossain', adminRole: 'compliance' },
  { userId: 'a-finance', name: 'Mahmud Alam', adminRole: 'finance' },
  { userId: 'a-finance-2', name: 'Nusrat Jahan', adminRole: 'finance' },
  { userId: 'a-property', name: 'Imran Chowdhury', adminRole: 'property_manager' },
  { userId: 'a-moderator', name: 'Mithila Sen', adminRole: 'community_moderator' },
  { userId: 'a-support', name: 'Rakib Sarker', adminRole: 'support' },
];

/** First seeded staff member holding a role (used when the switcher picks a role rather than a person). */
export function staffForRole(adminRole: AdminRole): { userId: ID; name: string; adminRole: AdminRole } {
  return STAFF_ACCOUNTS.find((s) => s.adminRole === adminRole) ?? STAFF_ACCOUNTS[0];
}

let current: Session | null = read();
const listeners = new Set<() => void>();

function read(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (!s || !s.userId || !s.role) return null;
    return s;
  } catch {
    return null;
  }
}

function write(s: Session | null) {
  current = s;
  try {
    if (s) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  syncDataSession(s);
  listeners.forEach((l) => l());
}

/**
 * Keep the data layer's own session (store.session.userId / staffId, used by
 * currentUser(), currentStaff(), useCurrentUser() and the AI tools) in step with
 * the router session, so the acting user is the same everywhere.
 */
function syncDataSession(s: Session | null) {
  try {
    if (!s) {
      dataLogout('all');
      return;
    }
    // Clear the other scope first so an investor → staff switch does not leave both set.
    dataLogout(s.role === 'admin' ? 'portal' : 'admin');
    dataSignIn(s.userId); // no-op (NOT_FOUND) when the store is not booted yet; resynced on boot below
  } catch {
    /* data layer not ready */
  }
}

/** Called once the store is booted (main.tsx) so a persisted router session is mirrored into the data session. */
export function resyncDataSession(): void {
  syncDataSession(current);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      current = read();
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return current;
}

export function getSession(): Session | null {
  return current;
}

export function signIn(input: { userId: ID; role: UserRole; adminRole?: AdminRole; name?: string }) {
  write({ ...input, signedInAt: new Date().toISOString() });
}

export function signOut() {
  write(null);
}

/**
 * Dev helper: switch between investor / owner / admin using the deterministic demo ids.
 * For admin, the staff member matching `adminRole` is signed in (the data-layer
 * actor matches the role), so role gating is exercised with a real staff record.
 */
export function switchRole(role: UserRole, adminRole?: AdminRole) {
  if (role === 'admin') {
    const staff = staffForRole(adminRole ?? 'super_admin');
    write({ userId: staff.userId, role: 'admin', adminRole: staff.adminRole, name: staff.name, signedInAt: new Date().toISOString() });
    return;
  }
  const u = DEV_USERS[role];
  write({ userId: u.userId, role, adminRole: undefined, name: u.name, signedInAt: new Date().toISOString() });
}

/** Sign in as a specific seeded staff member (login staff picker, console switcher). */
export function signInAsStaff(staffId: ID) {
  const staff = STAFF_ACCOUNTS.find((s) => s.userId === staffId) ?? STAFF_ACCOUNTS[0];
  write({ userId: staff.userId, role: 'admin', adminRole: staff.adminRole, name: staff.name, signedInAt: new Date().toISOString() });
}

export function useSession() {
  const session = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const doSignIn = useCallback(signIn, []);
  const doSignOut = useCallback(signOut, []);
  const doSwitchRole = useCallback(switchRole, []);
  const doSignInAsStaff = useCallback(signInAsStaff, []);
  return {
    session,
    isAuthenticated: !!session,
    role: session?.role ?? null,
    adminRole: session?.adminRole ?? null,
    userId: session?.userId ?? null,
    signIn: doSignIn,
    signOut: doSignOut,
    switchRole: doSwitchRole,
    signInAsStaff: doSignInAsStaff,
  };
}
