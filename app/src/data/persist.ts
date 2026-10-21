// IndexedDB persistence (idb) + BroadcastChannel cross-tab sync.
// db 'lakeside', store 'state', key 'root'. Saves are debounced (300 ms); after a
// save, other tabs are told the version and reload from IndexedDB.

import { openDB, type IDBPDatabase } from 'idb';
import { events } from '../lib/events.ts';
import { randomToken } from '../lib/id.ts';
import { SCHEMA_VERSION, seedState } from './seed.ts';
import { useStore } from './store.ts';
import type { PlatformState } from './types.ts';

const DB_NAME = 'lakeside';
const STORE = 'state';
const KEY = 'root';
const CHANNEL = 'lakeside-state';
const SAVE_DEBOUNCE_MS = 300;

export const TAB_ID = randomToken(6);

let dbPromise: Promise<IDBPDatabase> | null = null;
let channel: BroadcastChannel | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: PlatformState | null = null;
let saving: Promise<void> | null = null;
let booted = false;
let unsubscribe: (() => void) | null = null;

interface ChannelMessage {
  type: 'changed' | 'reset';
  tabId: string;
  version: number;
}

export function isPersistAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      },
    });
  }
  return dbPromise;
}

async function readRoot(): Promise<PlatformState | undefined> {
  if (!isPersistAvailable()) return undefined;
  try {
    const d = await db();
    return (await d.get(STORE, KEY)) as PlatformState | undefined;
  } catch (e) {
    console.warn('[persist] read failed', e);
    return undefined;
  }
}

async function writeRoot(state: PlatformState): Promise<void> {
  if (!isPersistAvailable()) return;
  const d = await db();
  await d.put(STORE, state, KEY);
}

function broadcast(msg: Omit<ChannelMessage, 'tabId'>): void {
  try {
    channel?.postMessage({ ...msg, tabId: TAB_ID } satisfies ChannelMessage);
  } catch {
    /* ignore */
  }
}

/** Write now (used by the debounce and by flush on page hide). */
async function saveNow(): Promise<void> {
  const state = pending;
  pending = null;
  if (!state) return;
  const version = useStore.getState().version;
  saving = writeRoot(state)
    .then(() => broadcast({ type: 'changed', version }))
    .catch((e) => console.warn('[persist] save failed', e))
    .finally(() => {
      saving = null;
    });
  await saving;
}

/** Debounced save; call after every local commit (the store subscription does this). */
export function scheduleSave(state: PlatformState): void {
  if (!isPersistAvailable()) return;
  pending = state;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void saveNow();
  }, SAVE_DEBOUNCE_MS);
}

/** Flush any pending save immediately (page hide). */
export async function flush(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  await saveNow();
  if (saving) await saving;
}

function isCompatible(s: PlatformState | undefined): s is PlatformState {
  return !!s && typeof s === 'object' && s.schemaVersion === SCHEMA_VERSION && !!s.users && !!s.properties;
}

async function handleRemoteChange(): Promise<void> {
  const remote = await readRoot();
  if (!isCompatible(remote)) return;
  const prev = useStore.getState().state;
  useStore.getState().replaceState(remote, 'remote');
  events.emit('state_reloaded', { version: useStore.getState().version, reason: 'broadcast' });
  // surface new live items to this tab too (toasts), without re-running the engine here
  const prevTradeId = prev.trades[0]?.id;
  let n = 0;
  for (const t of remote.trades) {
    if (t.id === prevTradeId || n >= 3) break;
    events.emit('live', { type: 'trade', trade: t });
    n++;
  }
  const prevNewsId = prev.news[0]?.id;
  if (remote.news[0] && remote.news[0].id !== prevNewsId) events.emit('live', { type: 'news', item: remote.news[0] });
}

/**
 * Load the state from IndexedDB (or seed on first run / schema mismatch), wire the
 * save subscription and the BroadcastChannel. Safe to call more than once.
 */
export async function boot(): Promise<PlatformState> {
  if (booted) return useStore.getState().state;
  booted = true;

  let state = await readRoot();
  if (!isCompatible(state)) {
    state = seedState();
    try {
      await writeRoot(state);
    } catch (e) {
      console.warn('[persist] initial write failed', e);
    }
  }
  useStore.getState().replaceState(state, 'boot');
  events.emit('state_reloaded', { version: useStore.getState().version, reason: 'boot' });

  unsubscribe?.();
  unsubscribe = useStore.subscribe((cur, prev) => {
    if (cur.version !== prev.version && cur.lastCommitSource === 'local') scheduleSave(cur.state);
  });

  if (typeof BroadcastChannel !== 'undefined' && !channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (ev: MessageEvent<ChannelMessage>) => {
      const msg = ev.data;
      if (!msg || msg.tabId === TAB_ID) return;
      void handleRemoteChange();
    };
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      void flush();
    });
  }
  return state;
}

/** Wipe the saved state, reseed, persist and notify other tabs. */
export async function resetToSeed(seed?: number): Promise<PlatformState> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pending = null;
  const state = seedState(seed ? { seed } : {});
  try {
    await writeRoot(state);
  } catch (e) {
    console.warn('[persist] reset write failed', e);
  }
  useStore.getState().replaceState(state, 'boot');
  events.emit('state_reloaded', { version: useStore.getState().version, reason: 'reset' });
  broadcast({ type: 'reset', version: useStore.getState().version });
  return state;
}

/** Approximate serialized size of the current state in bytes (admin diagnostics). */
export function serializedSize(state: PlatformState = useStore.getState().state): number {
  return JSON.stringify(state).length;
}
