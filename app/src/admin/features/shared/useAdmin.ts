// Admin hooks shared by every console page: the signed-in staff member and the
// permissions of their role, viewer-bound formatting, a toast wrapper for
// action results and an audit-trail selector.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '@/lib/session';
import { usePrefs } from '@/i18n/prefs';
import { useT } from '@/i18n/useT';
import { useToast } from '@/components/ui/Toast';
import {
  can,
  format,
  useStore,
  type AdminRole,
  type AuditEntry,
  type Currency,
  type DateStyle,
  type ID,
  type ISODate,
  type Lang,
  type Money,
  type Permission,
  type PlatformState,
  type Result,
  type User,
} from '@/data';

// ---------- staff + permissions ----------

export interface StaffContext {
  ready: boolean;
  staff?: User;
  staffId?: ID;
  role?: AdminRole;
  can: (permission: Permission) => boolean;
}

/**
 * The signed-in staff member. The console session (lib/session) carries the id
 * and the role chosen in the role switcher; the staff record comes from state.
 */
export function useStaff(): StaffContext {
  const { userId, adminRole } = useSession();
  const ready = useStore((st) => st.ready);
  const storeStaffId = useStore((st) => st.session.staffId);
  const staffMap = useStore((st) => st.state.staff);
  return useMemo(() => {
    const staff = (userId ? staffMap[userId] : undefined) ?? (storeStaffId ? staffMap[storeStaffId] : undefined);
    const role = adminRole ?? staff?.adminRole;
    return { ready, staff, staffId: staff?.id, role, can: (p: Permission) => can(role, p) };
  }, [ready, userId, adminRole, storeStaffId, staffMap]);
}

// ---------- formatting bound to viewer preferences ----------

export interface AdminFmt {
  lang: Lang;
  currency: Currency;
  money: (amount: Money, opts?: { short?: boolean; signed?: boolean; decimals?: number; bare?: boolean }) => string;
  bdt: (amount: Money, opts?: { short?: boolean }) => string;
  num: (n: number, decimals?: number) => string;
  pct: (n: number, decimals?: number, signed?: boolean) => string;
  date: (iso: ISODate | undefined | null, style?: DateStyle) => string;
  dateTime: (iso: ISODate | undefined | null) => string;
  relative: (iso: ISODate) => string;
  days: (n: number) => string;
  digits: (s: string | number) => string;
}

export function useFmt(): AdminFmt {
  const { lang, currency } = usePrefs();
  return useMemo<AdminFmt>(
    () => ({
      lang,
      currency,
      money: (amount, opts) => format.money(amount, currency, lang, opts),
      bdt: (amount, opts) => format.money(amount, 'BDT', lang, opts),
      num: (n, decimals = 0) => format.number(n, { decimals, lang }),
      pct: (n, decimals = 1, signed = false) => format.pct(n, lang, decimals, signed),
      date: (iso, style) => format.date(iso, lang, style),
      dateTime: (iso) => format.dateTime(iso, lang),
      relative: (iso) => format.relativeTime(iso, lang),
      days: (n) => format.daysLabel(n, lang),
      digits: (s) => format.localiseDigits(s, lang),
    }),
    [lang, currency],
  );
}

// ---------- action runner ----------

/**
 * Runs an action result through the toast system: success toast when a title
 * is given, error toast on failure. Returns the data or undefined.
 */
export function useRunAction() {
  const toast = useToast();
  const { t } = useT();
  return useCallback(
    <T,>(result: Result<T>, success?: { title: string; description?: string }): T | undefined => {
      if (result.ok) {
        if (success) toast.success(success.title, success.description);
        return result.data;
      }
      toast.error(t('adminA.shared.actionFailed'), result.error);
      return undefined;
    },
    [toast, t],
  );
}

// ---------- audit ----------

export interface AuditFilter {
  targetType?: string;
  targetId?: ID;
  /** Match actions starting with any of these prefixes (e.g. 'pricing.'). */
  actionPrefix?: string | string[];
  actorId?: ID;
  limit?: number;
}

export function selectAudit(s: PlatformState, f: AuditFilter): AuditEntry[] {
  const prefixes = f.actionPrefix ? (Array.isArray(f.actionPrefix) ? f.actionPrefix : [f.actionPrefix]) : undefined;
  const out: AuditEntry[] = [];
  for (const e of s.audit) {
    if (f.targetType && e.targetType !== f.targetType) continue;
    if (f.targetId && e.targetId !== f.targetId) continue;
    if (f.actorId && e.actorId !== f.actorId) continue;
    if (prefixes && !prefixes.some((p) => e.action.startsWith(p))) continue;
    out.push(e);
    if (f.limit && out.length >= f.limit) break;
  }
  return out;
}

export function useAudit(f: AuditFilter): AuditEntry[] {
  const audit = useStore((st) => st.state.audit);
  const key = JSON.stringify(f);
  return useMemo(() => selectAudit({ audit } as PlatformState, JSON.parse(key) as AuditFilter), [audit, key]);
}

// ---------- names ----------

export function personName(s: Pick<PlatformState, 'staff' | 'users'>, id: ID | undefined, lang: Lang = 'en'): string {
  if (!id) return '—';
  const u = s.staff[id] ?? s.users[id];
  if (!u) return id;
  return lang === 'bn' && u.nameBn ? u.nameBn : u.name;
}

export function propertyLabel(p: { name: string; nameBn?: string } | undefined, lang: Lang): string {
  if (!p) return '—';
  return lang === 'bn' && p.nameBn ? p.nameBn : p.name;
}

/** Hours since an ISO timestamp (fractional). */
export function hoursSince(iso: ISODate, now: number = Date.now()): number {
  return Math.max(0, (now - new Date(iso).getTime()) / 3_600_000);
}

/** True when the viewport matches the media query (SSR-safe, updates on resize). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Local calendar date as YYYY-MM-DD (for <input type="date"> defaults). */
export function todayLocal(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
