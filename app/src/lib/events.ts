// Tiny typed event emitter. The live engine and the actions publish here so the
// UI can toast "live buy" notifications, refresh queues, etc. without coupling
// to the store internals.

import type { ID, LiveEvent, NotificationLog } from '../data/types.ts';

export type Listener<T> = (payload: T) => void;

export interface Emitter<Events extends Record<string, unknown>> {
  on<K extends keyof Events>(type: K, fn: Listener<Events[K]>): () => void;
  once<K extends keyof Events>(type: K, fn: Listener<Events[K]>): () => void;
  off<K extends keyof Events>(type: K, fn: Listener<Events[K]>): void;
  emit<K extends keyof Events>(type: K, payload: Events[K]): void;
  clear(): void;
}

export function createEmitter<Events extends Record<string, unknown>>(): Emitter<Events> {
  const map = new Map<keyof Events, Set<Listener<never>>>();
  const emitter: Emitter<Events> = {
    on(type, fn) {
      let set = map.get(type);
      if (!set) {
        set = new Set();
        map.set(type, set);
      }
      set.add(fn as Listener<never>);
      return () => emitter.off(type, fn);
    },
    once(type, fn) {
      const off = emitter.on(type, (p) => {
        off();
        fn(p);
      });
      return off;
    },
    off(type, fn) {
      map.get(type)?.delete(fn as Listener<never>);
    },
    emit(type, payload) {
      const set = map.get(type);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try {
          (fn as Listener<Events[typeof type]>)(payload);
        } catch (err) {
          // listeners must never break the emitter
          if (typeof console !== 'undefined') console.error('[events] listener failed', err);
        }
      }
    },
    clear() {
      map.clear();
    },
  };
  return emitter;
}

/** Application-wide event map. Add keys here as features need them. */
export interface AppEvents extends Record<string, unknown> {
  /** Every live engine event (price tick, trade, news, queue arrivals, milestone photo). */
  live: LiveEvent;
  /** A notification was logged for a user (in_app/email/sms). UI may toast the in_app one. */
  notification: NotificationLog;
  /** State replaced from another tab (BroadcastChannel) or after reset. */
  state_reloaded: { version: number; reason: 'broadcast' | 'reset' | 'boot' };
  /** Any committed mutation. `action` is the dotted action name (e.g. "payment.verify"). */
  mutation: { action: string; actorId?: ID; targetId?: ID; version: number };
  /** Simple UI toast request from the data layer (rare; prefer `live` / `notification`). */
  toast: { kind: 'info' | 'success' | 'warning' | 'error'; title: string; body?: string };
}

/** Singleton emitter used by the engine, persist layer and actions. */
export const events: Emitter<AppEvents> = createEmitter<AppEvents>();
