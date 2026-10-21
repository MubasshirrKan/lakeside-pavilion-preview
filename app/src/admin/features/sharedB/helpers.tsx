// Admin agent B shared helpers: actor resolution, page-level permission gate,
// section card, bar lists, CSV/print/download utilities and date-input adapters.

import { useMemo, type ReactNode } from 'react';
import { Card, CardHeader, EmptyState } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useT } from '@/i18n/useT';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/cn';
import { usePlatform, type ID, type Lang, type Permission, type User } from '@/data';
import { useStaff, useFmt } from '../shared/useAdmin';
import { RoleGate } from '../shared/RoleGate';
import { PageLoading } from '../shared/bits';

// ---------- actor ----------

/** Signed-in staff member plus the id to pass as `actorId` to data actions. */
export function useActor() {
  const staff = useStaff();
  const { userId } = useSession();
  const actorId = staff.staffId ?? userId ?? '';
  return { ...staff, actorId };
}

// ---------- page gate ----------

export function PageGate({ permission, title, children }: { permission: Permission | Permission[]; title: ReactNode; children: ReactNode }) {
  const { ready, can } = useStaff();
  const { t } = useT();
  const list = Array.isArray(permission) ? permission : [permission];
  if (!ready) return <PageLoading />;
  if (!list.some((p) => can(p))) {
    return (
      <>
        <PageHeader title={title} />
        <RoleGate permission={permission} match="any">
          {null}
        </RoleGate>
        <EmptyState className="mt-4" title={t('adminB.shared.noAccess')} description={t('adminB.shared.noAccessHint')} />
      </>
    );
  }
  return <>{children}</>;
}

// ---------- layout bits ----------

export function Section({ title, subtitle, actions, icon, children, className, padding = 'md', bodyClassName }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode; children?: ReactNode; className?: string; padding?: 'none' | 'sm' | 'md' | 'lg'; bodyClassName?: string }) {
  return (
    <Card padding={padding} className={cn('flex min-w-0 flex-col gap-4', className)}>
      <CardHeader title={title} subtitle={subtitle} actions={actions} icon={icon} />
      <div className={cn('flex flex-col gap-4', bodyClassName)}>{children}</div>
    </Card>
  );
}

export interface BarItem {
  key: string;
  label: ReactNode;
  value: number;
  tone?: 'brand' | 'accent' | 'success' | 'warn' | 'danger' | 'info' | 'neutral';
  hint?: ReactNode;
}

const barTone: Record<NonNullable<BarItem['tone']>, string> = {
  brand: 'bg-brand',
  accent: 'bg-accent',
  success: 'bg-success',
  warn: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-info',
  neutral: 'bg-text-3',
};

/** Horizontal bar list for funnels and breakdowns (counts only). */
export function BarList({ items, format, className, showPct, total }: { items: BarItem[]; format?: (n: number) => string; className?: string; showPct?: boolean; total?: number }) {
  const fmt = useFmt();
  const max = Math.max(1, ...items.map((i) => i.value));
  const sum = total ?? items.reduce((a, i) => a + i.value, 0);
  const f = format ?? ((n: number) => fmt.num(n));
  return (
    <ul className={cn('flex flex-col gap-2.5', className)}>
      {items.map((it) => (
        <li key={it.key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-text-2">
              <span className="truncate">{it.label}</span>
              {it.hint && <span className="text-text-3">{it.hint}</span>}
            </span>
            <span className="tabular font-medium text-text">
              {f(it.value)}
              {showPct && sum > 0 && <span className="ml-1 text-text-3">({fmt.pct((it.value / sum) * 100, 0)})</span>}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-pill bg-surface-3">
            <div className={cn('h-full rounded-pill transition-[width]', barTone[it.tone ?? 'brand'])} style={{ width: `${(it.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Small label/value stat used inside cards. */
export function Stat({ label, value, hint, className }: { label: ReactNode; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-0.5 rounded-md border border-line bg-surface-2/50 px-3 py-2', className)}>
      <span className="text-2xs uppercase tracking-wide text-text-3">{label}</span>
      <span className="text-base font-semibold tabular text-text">{value}</span>
      {hint && <span className="text-xs text-text-3">{hint}</span>}
    </div>
  );
}

// ---------- names ----------

export function displayName(u: { name: string; nameBn?: string } | undefined, lang: Lang): string {
  if (!u) return '—';
  return lang === 'bn' && u.nameBn ? u.nameBn : u.name;
}

export function useUsers(): User[] {
  const s = usePlatform();
  return useMemo(() => Object.values(s.users).sort((a, b) => a.name.localeCompare(b.name)), [s.users]);
}

export function useStaffList(): User[] {
  const s = usePlatform();
  return useMemo(() => Object.values(s.staff).sort((a, b) => a.name.localeCompare(b.name)), [s.staff]);
}

export function useNameOf(): (id: ID | undefined) => string {
  const s = usePlatform();
  const { lang } = useT();
  return useMemo(
    () => (id?: ID) => {
      if (!id) return '—';
      const u = s.users[id] ?? s.staff[id];
      return u ? displayName(u, lang) : id;
    },
    [s.users, s.staff, lang],
  );
}

// ---------- files ----------

export function downloadText(filename: string, content: string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function csvCell(v: unknown): string {
  const s = v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rowsToCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const lines = [columns.map(csvCell).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c])).join(','));
  return `﻿${lines.join('\n')}`;
}

/** Open an HTML document in a new window and trigger print. Returns false when blocked. */
export function openPrintWindow(html: string): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => {
    try {
      w.print();
    } catch {
      /* ignore */
    }
  }, 400);
  return true;
}

// ---------- date inputs ----------

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** ISO -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** ISO -> YYYY-MM-DD (local). */
export function toDateInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateInput(v: string, endOfDay = false): string | undefined {
  if (!v) return undefined;
  const d = new Date(`${v}T${endOfDay ? '23:59:59' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split('-').map(Number);
  const from = new Date(y, m - 1, 1, 0, 0, 0);
  const to = new Date(y, m, 0, 23, 59, 59);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function currentMonthValue(offset = 0): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function isOverdue(iso: string | undefined, done: boolean): boolean {
  return !!iso && !done && new Date(iso).getTime() < Date.now();
}
