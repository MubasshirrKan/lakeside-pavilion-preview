// Acquisition context for registration: `?ref=` and `utm_*` read from the /register
// URL (landing links) and kept in sessionStorage for the whole wizard, so the values
// survive the OTP step and a reload before the account is created.

import type { UtmTags } from '@/data/types';

export interface Acquisition {
  ref?: string;
  utm?: UtmTags;
  landedAt: string;
}

const KEY = 'lp.acquisition.v1';
const UTM_KEYS: (keyof UtmTags)[] = ['source', 'medium', 'campaign', 'content', 'term'];

/** Read ref/utm_* from a search string; undefined when none are present. */
export function parseAcquisition(search: string = typeof window !== 'undefined' ? window.location.search : ''): Acquisition | undefined {
  const params = new URLSearchParams(search);
  const ref = params.get('ref')?.trim().toUpperCase() || undefined;
  const utm: UtmTags = {};
  for (const k of UTM_KEYS) {
    const v = params.get(`utm_${k}`)?.trim();
    if (v) utm[k] = v.slice(0, 120);
  }
  if (ref) utm.ref = ref;
  if (!ref && !Object.keys(utm).length) return undefined;
  return { ref, utm: Object.keys(utm).length ? utm : undefined, landedAt: new Date().toISOString() };
}

/** Capture from the current URL (if any) and persist; returns what is stored. */
export function captureAcquisition(): Acquisition | undefined {
  const fromUrl = parseAcquisition();
  if (fromUrl) {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(fromUrl));
    } catch {
      /* ignore */
    }
    return fromUrl;
  }
  return getAcquisition();
}

export function getAcquisition(): Acquisition | undefined {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Acquisition) : undefined;
  } catch {
    return undefined;
  }
}

export function clearAcquisition(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
