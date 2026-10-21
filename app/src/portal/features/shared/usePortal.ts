// Shared hooks for portal agent C pages: current user, readiness, formatting
// bound to the language/currency preference, and a Result -> toast helper.

import { useCallback, useMemo } from 'react';
import { format, useStore, type Currency, type Lang, type Money, type Result, type User } from '@/data';
import { useSession } from '@/lib/session';
import { usePrefs } from '@/i18n/prefs';
import { useToast } from '@/components/ui/Toast';

/** The signed-in portal user; the router session (src/lib/session.ts) is the single source of identity. */
export function usePortalUser(): User | undefined {
  const { userId } = useSession();
  return useStore((st) => (userId ? st.state.users[userId] : undefined));
}

export function useDataReady(): boolean {
  return useStore((st) => st.ready);
}

export interface Fmt {
  lang: Lang;
  currency: Currency;
  money: (amount: Money, opts?: { short?: boolean; signed?: boolean; decimals?: number; bare?: boolean; currency?: Currency }) => string;
  number: (value: number, decimals?: number) => string;
  pct: (value: number, decimals?: number, signed?: boolean) => string;
  date: (iso: string | Date | undefined | null, style?: 'short' | 'medium' | 'long' | 'numeric' | 'month') => string;
  time: (iso: string | Date | undefined | null) => string;
  dateTime: (iso: string | Date | undefined | null) => string;
  relative: (iso: string | Date) => string;
  days: (n: number) => string;
  digits: (s: string | number) => string;
}

/** Money/date helpers bound to the current language + currency preference. */
export function useFmt(): Fmt {
  const { lang, currency } = usePrefs();
  const money = useCallback<Fmt['money']>(
    (amount, opts = {}) => format.money(amount, opts.currency ?? currency, lang, { short: opts.short, signed: opts.signed, decimals: opts.decimals, bare: opts.bare }),
    [lang, currency],
  );
  return useMemo<Fmt>(
    () => ({
      lang,
      currency,
      money,
      number: (v, decimals = 0) => format.number(v, { decimals, lang, grouping: currency === 'USD' ? 'western' : 'indian' }),
      pct: (v, decimals = 1, signed = false) => format.pct(v, lang, decimals, signed),
      date: (iso, style = 'medium') => format.date(iso, lang, style),
      time: (iso) => format.time(iso, lang),
      dateTime: (iso) => format.dateTime(iso, lang),
      relative: (iso) => format.relativeTime(iso, lang),
      days: (n) => format.daysLabel(n, lang),
      digits: (s) => format.localiseDigits(s, lang),
    }),
    [lang, currency, money],
  );
}

/** Returns a function that toasts the error of a failed Result (and an optional success message) and narrows the type. */
export function useResult() {
  const toast = useToast();
  return useCallback(
    <T,>(res: Result<T>, success?: string): res is { ok: true; data: T } => {
      if (!res.ok) {
        toast.error(res.error);
        return false;
      }
      if (success) toast.success(success);
      return true;
    },
    [toast],
  );
}

export function displayName(u: User | undefined, lang: Lang): string {
  if (!u) return '';
  return lang === 'bn' && u.nameBn ? u.nameBn : u.name;
}

/** "Rahim Uddin" -> "Rahim U." for lists where full names should not be shown. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/** Small localStorage-backed set hook helper (per-viewer convenience, never source of truth). */
export function readLocalSet(key: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function writeLocalSet(key: string, set: Set<string>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    /* storage unavailable */
  }
}

/** Trigger a client-side download of text content. */
export function downloadText(fileName: string, content: string, mime = 'text/html;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
