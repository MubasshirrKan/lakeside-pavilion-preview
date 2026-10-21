// Thin adapter between the portal pages (agent A) and the data layer.
// Everything here either re-exports a data-layer export or papers over a gap
// that is marked with `// TODO(data)` so the main session can reconcile.

import { useCallback, useEffect, useMemo } from 'react';
import {
  auth,
  events,
  format,
  initData,
  kyc,
  leads,
  orders,
  useStore,
  type Currency,
  type ID,
  type Lang,
  type LiveEvent,
  type Money,
  type User,
  type UserRole,
  type UtmTags,
} from '@/data';
import { signIn as sessionSignIn, useSession as useAppSession } from '@/lib/session';
import { usePrefs } from '@/i18n/prefs';

// ---------- boot ----------

let bootPromise: Promise<void> | null = null;

/** main.tsx boots the store before render; this stays as an idempotent safety net for direct page mounts (tests, storybook). */
export function ensureData(): Promise<void> {
  if (!bootPromise) {
    bootPromise = initData().catch((e) => {
      console.error('[portal] data boot failed', e);
      bootPromise = null;
    }) as Promise<void>;
  }
  return bootPromise;
}

export function useDataReady(): boolean {
  const ready = useStore((st) => st.ready);
  useEffect(() => {
    if (!ready) void ensureData();
  }, [ready]);
  return ready;
}

// ---------- session bridge ----------

/**
 * The router session (src/lib/session.ts) is the single source of identity; its
 * ids are the seed ids (u-rahim, u-nasrin, a-super), so no remapping is needed.
 */
export function usePortalUser(): User | undefined {
  const { userId } = useAppSession();
  return useStore((st) => (userId ? st.state.users[userId] ?? st.state.staff[userId] : undefined));
}

/** Sign in: the data layer validates the account and sets lang/currency; the router session carries identity. */
export function enterAs(userId: ID): { ok: true; user: User } | { ok: false; error: string } {
  const res = auth.signIn(userId);
  if (!res.ok) return { ok: false, error: res.error };
  const u = res.data;
  const role: UserRole = u.role;
  sessionSignIn({ userId: u.id, role, adminRole: u.adminRole, name: u.name });
  return { ok: true, user: u };
}

/** Dev quick-enter buttons on the login page map to the seed's demo users. */
export function enterDemo(role: UserRole) {
  const id = role === 'investor' ? 'u-rahim' : role === 'owner' ? 'u-nasrin' : 'a-super';
  return enterAs(id);
}

// ---------- OTP ----------

export interface OtpIssue {
  phone: string;
  expiresAt: string;
  known: boolean;
}

export function requestOtp(phone: string): { ok: true; data: OtpIssue } | { ok: false; error: string } {
  const res = auth.requestOtp(phone);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: { phone: res.data.phone, expiresAt: res.data.expiresAt, known: res.data.known } };
}

/**
 * TODO(data): the spec says any 6-digit code is accepted in this build, while
 * `auth.verifyOtp` only accepts the deterministic code. We validate the shape
 * here and sign the user in directly via `auth.signIn`.
 */
export function loginWithPhone(phone: string, otp: string): { ok: true; user: User } | { ok: false; error: string; code: string } {
  if (!/^\d{6}$/.test(otp.trim())) return { ok: false, error: 'Enter the 6-digit code.', code: 'INVALID_OTP' };
  // Real path first: the deterministic code issued by auth.requestOtp.
  const real = auth.loginByPhone(phone, otp);
  if (real.ok) {
    const r = enterAs(real.data.id);
    return r.ok ? { ok: true, user: r.user } : { ok: false, error: r.error, code: 'INTERNAL' };
  }
  if (real.code !== 'INVALID_OTP') return { ok: false, error: real.error, code: real.code };
  // Fallback: any well-formed 6-digit code is accepted in this build (no SMS gateway).
  const s = useStore.getState().state;
  const norm = normalisePhone(phone);
  const user = Object.values(s.users).find((u) => u.phone === norm) ?? Object.values(s.staff).find((u) => u.phone === norm);
  if (!user) return { ok: false, error: 'No account for this mobile number. Register first.', code: 'NOT_FOUND' };
  if (user.registrationStatus === 'suspended') return { ok: false, error: 'This account is suspended. Contact support.', code: 'SUSPENDED' };
  const r = enterAs(user.id);
  if (!r.ok) return { ok: false, error: r.error, code: 'INTERNAL' };
  return { ok: true, user: r.user };
}

export function normalisePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('01')) return `+88${digits}`;
  return `+${digits}`;
}

export function userByPhone(phone: string): User | undefined {
  const s = useStore.getState().state;
  const norm = normalisePhone(phone);
  return Object.values(s.users).find((u) => u.phone === norm);
}

// ---------- registration ----------

export interface RegisterAccountInput {
  name: string;
  phone: string;
  email: string;
  /** TODO(data): `User` has no credential field; the password is validated in the UI and not persisted. */
  password: string;
  country: string;
  isNrb: boolean;
  referralCode?: string;
  lang: Lang;
  currency: Currency;
  /** `?ref=` / `utm_*` captured on /register (src/lib/acquisition.ts). */
  acquisition?: { ref?: string; utm?: UtmTags; landedAt?: string };
}

export function registerAccount(input: RegisterAccountInput): { ok: true; user: User } | { ok: false; error: string; code: string } {
  const res = auth.register({
    name: input.name,
    phone: input.phone,
    email: input.email,
    country: input.country,
    isNrb: input.isNrb,
    referralCode: input.referralCode || undefined,
    lang: input.lang,
    currency: input.currency,
    acquisition: input.acquisition,
  });
  if (!res.ok) return { ok: false, error: res.error, code: res.code };
  const r = enterAs(res.data.id);
  if (!r.ok) return { ok: false, error: r.error, code: 'INTERNAL' };
  return { ok: true, user: r.user };
}

// ---------- KYC (direct re-exports) ----------

export const saveKycStep = kyc.saveKycStep;
export const addKycDocument = kyc.addKycDocument;
export const removeKycDocument = kyc.removeKycDocument;
export const submitKyc = kyc.submitKyc;
export const validateKyc = kyc.validateKyc;

// ---------- leads, cart ----------

export const createLead = leads.createLead;
export const addToCart = orders.addToCart;
export const previewLines = orders.previewLines;

// ---------- live events ----------

export function useLiveEvents(handler: (e: LiveEvent) => void, deps: unknown[] = []): void {
  useEffect(() => {
    const off = events.on('live', handler);
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// ---------- formatting bound to prefs ----------

export interface Fmt {
  lang: Lang;
  currency: Currency;
  money: (amount: Money, opts?: { short?: boolean; signed?: boolean; decimals?: number; bare?: boolean; currency?: Currency }) => string;
  number: (value: number, decimals?: number) => string;
  pct: (value: number, decimals?: number, signed?: boolean) => string;
  date: (iso: string | Date | undefined | null, style?: 'short' | 'medium' | 'long' | 'numeric' | 'month') => string;
  dateTime: (iso: string | Date | undefined | null) => string;
  relative: (iso: string | Date) => string;
  days: (n: number) => string;
  digits: (s: string | number) => string;
}

/** Money/date helpers bound to the current language + currency preference. */
export function useFmt(): Fmt {
  const { lang, currency } = usePrefs();
  const money = useCallback<Fmt['money']>((amount, opts = {}) => format.money(amount, opts.currency ?? currency, lang, { short: opts.short, signed: opts.signed, decimals: opts.decimals, bare: opts.bare }), [lang, currency]);
  return useMemo<Fmt>(
    () => ({
      lang,
      currency,
      money,
      number: (v, decimals = 0) => format.number(v, { decimals, lang, grouping: currency === 'USD' ? 'western' : 'indian' }),
      pct: (v, decimals = 1, signed = false) => format.pct(v, lang, decimals, signed),
      date: (iso, style = 'medium') => format.date(iso, lang, style),
      dateTime: (iso) => format.dateTime(iso, lang),
      relative: (iso) => format.relativeTime(iso, lang),
      days: (n) => format.daysLabel(n, lang),
      digits: (s) => format.localiseDigits(s, lang),
    }),
    [lang, currency, money],
  );
}

// ---------- misc ----------

export function useContactSettings() {
  return useStore((st) => st.state.settings?.contact);
}

export function nameFor(u: User | undefined, lang: Lang): string {
  if (!u) return '';
  return lang === 'bn' && u.nameBn ? u.nameBn : u.name;
}
