// Zustand root store: holds the persisted PlatformState, the session, and the
// transaction helper (`runTx`) every action uses. Collections are copy-on-write
// per transaction so selectors re-render only when their slice changed.

import { create } from 'zustand';
import { newId } from '../lib/id.ts';
import { events } from '../lib/events.ts';
import { setUsdRate } from './format.ts';
import { DEFAULT_AFFILIATE_RULES, DEFAULT_SETTINGS, DEFAULT_SHARE_RULES } from './rules.ts';
import { DEFAULT_SEED, SCHEMA_VERSION } from './seed.ts';
import type { AdminRole, AuditEntry, Currency, ID, ISODate, Lang, PlatformState, User, UserRole } from './types.ts';

// ---------- session ----------

export interface Session {
  /** Signed-in portal user (investor/owner). */
  userId: ID | null;
  /** Signed-in admin (staff). Both may be set in dev. */
  staffId: ID | null;
  lang: Lang;
  currency: Currency;
}

export const EMPTY_STATE: PlatformState = {
  schemaVersion: SCHEMA_VERSION,
  seed: DEFAULT_SEED,
  settings: DEFAULT_SETTINGS,
  users: {},
  properties: {},
  priceHistory: {},
  shareRules: [DEFAULT_SHARE_RULES],
  affiliateRules: [DEFAULT_AFFILIATE_RULES],
  lots: {},
  orders: {},
  payments: {},
  paymentConfirmations: {},
  trades: [],
  purchases: {},
  units: {},
  ownedUnits: {},
  referrals: {},
  payouts: {},
  posts: {},
  notices: {},
  news: [],
  polls: {},
  elections: {},
  leads: {},
  templates: {},
  notifications: [],
  reports: {},
  audit: [],
  tickets: {},
  staff: {},
};

export type CommitSource = 'local' | 'remote' | 'boot';

export interface RootStore {
  state: PlatformState;
  /** Monotonic counter bumped on every commit (local or remote). */
  version: number;
  /** Where the last commit came from; persist saves only 'local' commits. */
  lastCommitSource: CommitSource;
  ready: boolean;
  session: Session;
  setSession(patch: Partial<Session>): void;
  /** Replace the whole state (boot, reset, or another tab's change). */
  replaceState(state: PlatformState, source: CommitSource): void;
  /** Internal: commit a transaction result. Prefer runTx(). */
  _commit(next: PlatformState, meta: { action: string; actorId?: ID; targetId?: ID }): void;
}

const SESSION_KEY = 'lakeside.session';

function loadSession(): Session {
  const base: Session = { userId: null, staffId: null, lang: 'en', currency: 'BDT' };
  try {
    if (typeof localStorage === 'undefined') return base;
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Session>;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

function saveSession(s: Session): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export const useStore = create<RootStore>()((set, get) => ({
  state: EMPTY_STATE,
  version: 0,
  lastCommitSource: 'boot',
  ready: false,
  session: loadSession(),
  setSession(patch) {
    const session = { ...get().session, ...patch };
    saveSession(session);
    set({ session });
  },
  replaceState(state, source) {
    setUsdRate(state.settings?.usdRate ?? DEFAULT_SETTINGS.usdRate);
    set({ state, version: get().version + 1, lastCommitSource: source, ready: true });
  },
  _commit(next, meta) {
    const version = get().version + 1;
    setUsdRate(next.settings?.usdRate ?? DEFAULT_SETTINGS.usdRate);
    set({ state: next, version, lastCommitSource: 'local' });
    events.emit('mutation', { action: meta.action, actorId: meta.actorId, targetId: meta.targetId, version });
  },
}));

/** Non-hook access to the current state (actions, engine, scripts). */
export function getState(): PlatformState {
  return useStore.getState().state;
}

export function getSession(): Session {
  return useStore.getState().session;
}

// ---------- results ----------

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string; code: string };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const err = <T = never>(code: string, error: string): Result<T> => ({ ok: false, code, error });

export class TxError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// ---------- transactions ----------

export type RecordKeys =
  | 'users' | 'properties' | 'lots' | 'orders' | 'payments' | 'paymentConfirmations' | 'purchases' | 'units' | 'ownedUnits' | 'referrals' | 'payouts'
  | 'posts' | 'notices' | 'polls' | 'elections' | 'leads' | 'templates' | 'reports' | 'tickets' | 'staff';

export type ArrayKeys = 'trades' | 'news' | 'notifications' | 'audit' | 'shareRules' | 'affiliateRules';

export type ItemOf<K extends RecordKeys> = NonNullable<PlatformState[K]> extends Record<string, infer V> ? V : never;
export type ElemOf<K extends ArrayKeys> = PlatformState[K] extends (infer V)[] ? V : never;

const ARRAY_CAPS: Partial<Record<ArrayKeys, number>> = {
  trades: 300,
  news: 300,
  notifications: 4000,
  audit: 8000,
};

export interface Tx {
  /** Shallow-copied root; collections are copied on first write via put/del/push. */
  s: PlatformState;
  now: ISODate;
  /** Clock as ms. */
  nowMs: number;
  /** New runtime id with a prefix ('ord', 'pay', ...). */
  id(prefix: string): string;
  /** Upsert an item into a record collection (copy-on-write). */
  put<K extends RecordKeys>(coll: K, item: ItemOf<K>): ItemOf<K>;
  /** Clone-and-patch an existing record item; throws NOT_FOUND when missing. */
  patch<K extends RecordKeys>(coll: K, id: ID, patch: Partial<ItemOf<K>>): ItemOf<K>;
  del<K extends RecordKeys>(coll: K, id: ID): void;
  /** Prepend (default, newest first) or append to an array collection, honouring caps. */
  push<K extends ArrayKeys>(coll: K, item: ElemOf<K>, where?: 'start' | 'end'): ElemOf<K>;
  /** Replace an array collection wholesale (e.g. shareRules append). */
  setArray<K extends ArrayKeys>(coll: K, items: PlatformState[K]): void;
  /** Replace the price history of one property (copy-on-write on the outer record). */
  setPriceHistory(propertyId: ID, points: PlatformState['priceHistory'][string]): void;
  /** Get a user or staff member by id (staff live in `staff`). */
  actor(id: ID): User | undefined;
  /** Write an audit entry (admin actions). */
  audit(entry: Omit<AuditEntry, 'id' | 'at'> & { at?: ISODate }): AuditEntry;
  /** Run after the commit succeeds (emit events, toasts). */
  defer(fn: () => void): void;
  /** Abort the transaction with a coded error (typed as a readonly property so TS narrows after `if (!x) tx.fail(...)`). */
  readonly fail: (code: string, message: string) => never;
}

function createTx(base: PlatformState, now: Date): { tx: Tx; deferred: (() => void)[] } {
  const s: PlatformState = { ...base };
  const copied = new Set<string>();
  const deferred: (() => void)[] = [];
  const ensureRecord = (coll: RecordKeys) => {
    if (!copied.has(coll)) {
      // optional collections (e.g. `units` on older snapshots) start empty
      (s as unknown as Record<string, unknown>)[coll] = { ...((s[coll] ?? {}) as Record<string, unknown>) };
      copied.add(coll);
    }
    return s[coll] as unknown as Record<string, unknown>;
  };
  const ensureArray = (coll: ArrayKeys) => {
    if (!copied.has(coll)) {
      (s as unknown as Record<string, unknown>)[coll] = [...(s[coll] as unknown[])];
      copied.add(coll);
    }
    return s[coll] as unknown as unknown[];
  };
  const tx: Tx = {
    s,
    now: now.toISOString(),
    nowMs: now.getTime(),
    id: newId,
    put(coll, item) {
      ensureRecord(coll)[(item as { id: string }).id] = item;
      return item;
    },
    patch(coll, id, patch) {
      const existing = ((s[coll] ?? {}) as Record<string, unknown>)[id];
      if (!existing) throw new TxError('NOT_FOUND', `${coll}/${id} not found`);
      const next = { ...(existing as object), ...patch } as ItemOf<typeof coll>;
      ensureRecord(coll)[id] = next;
      return next;
    },
    del(coll, id) {
      delete ensureRecord(coll)[id];
    },
    push(coll, item, where = 'start') {
      const arr = ensureArray(coll);
      if (where === 'start') arr.unshift(item);
      else arr.push(item);
      const cap = ARRAY_CAPS[coll];
      if (cap && arr.length > cap) {
        if (where === 'start') arr.length = cap;
        else arr.splice(0, arr.length - cap);
      }
      return item;
    },
    setArray(coll, items) {
      (s as unknown as Record<string, unknown>)[coll] = items;
      copied.add(coll);
    },
    setPriceHistory(propertyId, points) {
      if (!copied.has('priceHistory')) {
        s.priceHistory = { ...s.priceHistory };
        copied.add('priceHistory');
      }
      s.priceHistory[propertyId] = points;
    },
    actor(id) {
      return s.staff[id] ?? s.users[id];
    },
    audit(entry) {
      const full: AuditEntry = { ...entry, id: newId('aud'), at: entry.at ?? tx.now };
      tx.push('audit', full, 'start');
      return full;
    },
    defer(fn) {
      deferred.push(fn);
    },
    fail: (code: string, message: string): never => {
      throw new TxError(code, message);
    },
  };
  return { tx, deferred };
}

export interface TxOptions {
  actorId?: ID;
  targetId?: ID;
  /** Override the clock (scripts, engine). */
  now?: Date;
}

/**
 * Run a mutation atomically. The function receives a Tx; if it throws a TxError
 * (via tx.fail) nothing is committed and an error Result is returned. Any other
 * exception is also caught and surfaced as code 'INTERNAL'.
 */
export function runTx<T>(action: string, fn: (tx: Tx) => T, opts: TxOptions = {}): Result<T> {
  const store = useStore.getState();
  const { tx, deferred } = createTx(store.state, opts.now ?? new Date());
  try {
    const data = fn(tx);
    store._commit(tx.s, { action, actorId: opts.actorId, targetId: opts.targetId });
    for (const d of deferred) {
      try {
        d();
      } catch (e) {
        console.error('[tx] deferred failed', e);
      }
    }
    return ok(data);
  } catch (e) {
    if (e instanceof TxError) return err(e.code, e.message);
    console.error(`[tx:${action}]`, e);
    return err('INTERNAL', e instanceof Error ? e.message : String(e));
  }
}

// ---------- role helpers (shared by actions) ----------

export const ALL_ADMIN_ROLES: AdminRole[] = ['super_admin', 'compliance', 'finance', 'property_manager', 'community_moderator', 'support'];

export function roleOf(user: User | undefined): AdminRole | UserRole | undefined {
  return user?.adminRole ?? user?.role;
}

/** Current portal user from the session, if any. */
export function currentUser(): User | undefined {
  const { state, session } = useStore.getState();
  return session.userId ? state.users[session.userId] : undefined;
}

/** Current staff member from the session, if any. */
export function currentStaff(): User | undefined {
  const { state, session } = useStore.getState();
  return session.staffId ? state.staff[session.staffId] : undefined;
}
