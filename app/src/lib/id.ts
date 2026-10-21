// Small id helpers shared by the data layer and UI.
// Runtime ids are time-ordered and collision-resistant; the seed generator uses
// its own deterministic factory (see src/data/seed.ts) so seeded ids are stable.

let counter = 0;

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

function base36(n: number, width: number): string {
  let s = '';
  let v = Math.floor(Math.abs(n));
  while (s.length < width) {
    s = ALPHABET[v % 36] + s;
    v = Math.floor(v / 36);
  }
  return s;
}

/** Random base36 string of the given length (crypto when available). */
export function randomToken(length = 8): string {
  const out: string[] = [];
  const c = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    c.getRandomValues(bytes);
    for (let i = 0; i < length; i++) out.push(ALPHABET[bytes[i] % 36]);
  } else {
    for (let i = 0; i < length; i++) out.push(ALPHABET[Math.floor(Math.random() * 36)]);
  }
  return out.join('');
}

/**
 * New runtime id: `<prefix>-<time36><counter36><random>`.
 * Example: `ord-m2k9x1a3-0f-7hq2`. Sortable by creation time within a tab.
 */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1296;
  return `${prefix}-${base36(Date.now(), 8)}${base36(counter, 2)}-${randomToken(4)}`;
}

/** Deterministic id factory used by the seed generator: `<prefix>-<n>` with a seed tag. */
export function createIdFactory(tag: string) {
  const counters = new Map<string, number>();
  return (prefix: string): string => {
    const n = (counters.get(prefix) ?? 0) + 1;
    counters.set(prefix, n);
    return `${prefix}-${tag}${n.toString(36).padStart(4, '0')}`;
  };
}

/** Human-friendly reference code (e.g. for orders/payments): `LP-7F3K2Q`. */
export function referenceCode(prefix = 'LP'): string {
  return `${prefix}-${randomToken(6).toUpperCase()}`;
}
