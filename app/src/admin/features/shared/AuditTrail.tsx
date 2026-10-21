// Audit trail panel: entries from state.audit filtered by target / action,
// with actor, role, relative time, note and an expandable before/after view.

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, History } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { usePlatform, type AuditEntry } from '@/data';
import { personName, useAudit, useFmt, type AuditFilter } from './useAdmin';

export interface AuditTrailProps extends AuditFilter {
  title?: ReactNode;
  /** Show at most this many (default 20); "show more" reveals the rest. */
  initial?: number;
  compact?: boolean;
  className?: string;
  emptyText?: ReactNode;
}

const ACTION_TONES: Record<string, 'success' | 'danger' | 'warn' | 'info' | 'neutral' | 'brand'> = {
  approve: 'success',
  verify: 'success',
  checker: 'success',
  maker: 'info',
  reject: 'danger',
  refund: 'warn',
  needs_changes: 'warn',
  freeze: 'danger',
  unfreeze: 'success',
  publish: 'brand',
  grant: 'warn',
  hardship: 'warn',
  suspend: 'danger',
  start: 'info',
};

function actionTone(action: string) {
  const last = action.split('.').pop() ?? '';
  return ACTION_TONES[last] ?? (action.includes('hardship') ? 'warn' : 'neutral');
}

/** Human label for an action: i18n override when present, otherwise the dotted key words. */
export function actionLabel(t: (k: string) => string, action: string): string {
  const key = `adminA.audit.actions.${action.replace(/\./g, '_')}`;
  const translated = t(key);
  if (translated !== key) return translated;
  return action.replace(/[._]/g, ' ');
}

function Diff({ before, after }: { before: unknown; after: unknown }) {
  const { t } = useT();
  const b = (before && typeof before === 'object' ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === 'object' ? after : {}) as Record<string, unknown>;
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
  if (!keys.length) {
    if (before === undefined && after === undefined) return null;
    return <pre className="overflow-x-auto rounded-md bg-surface-2 p-2 text-2xs">{JSON.stringify({ before, after }, null, 1)}</pre>;
  }
  const show = (v: unknown) => (v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full text-2xs">
        <thead className="bg-surface-2 text-text-3">
          <tr>
            <th className="px-2 py-1 text-left font-medium">{t('adminA.audit.field')}</th>
            <th className="px-2 py-1 text-left font-medium">{t('adminA.audit.before')}</th>
            <th className="px-2 py-1 text-left font-medium">{t('adminA.audit.after')}</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const changed = show(b[k]) !== show(a[k]);
            return (
              <tr key={k} className={cn('border-t border-line', changed && 'bg-warn-soft/40')}>
                <td className="px-2 py-1 font-mono">{k}</td>
                <td className="max-w-48 truncate px-2 py-1 text-text-2">{show(b[k])}</td>
                <td className={cn('max-w-48 truncate px-2 py-1', changed ? 'font-medium text-text' : 'text-text-2')}>{show(a[k])}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AuditEntryRow({ entry, compact }: { entry: AuditEntry; compact?: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const [open, setOpen] = useState(false);
  const name = personName(s, entry.actorId, lang);
  const hasDiff = entry.before !== undefined || entry.after !== undefined;
  return (
    <li className="flex gap-3 py-3">
      <Avatar name={name} src={s.staff[entry.actorId]?.avatarUrl} size={compact ? 'xs' : 'sm'} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-text">{name}</span>
          <Badge tone={actionTone(entry.action)} size="sm">
            {actionLabel(t, entry.action)}
          </Badge>
          <span className="text-xs text-text-3" title={entry.at ? fmt.dateTime(entry.at) : undefined}>
            {entry.at ? fmt.relative(entry.at) : '—'}
          </span>
          <span className="text-2xs uppercase tracking-wide text-text-3">{t(`admin.roles.${entry.actorRole}`) === `admin.roles.${entry.actorRole}` ? entry.actorRole : t(`admin.roles.${entry.actorRole}`)}</span>
        </div>
        {!compact && (
          <p className="mt-0.5 font-mono text-2xs text-text-3">
            {entry.targetType}/{entry.targetId}
          </p>
        )}
        {entry.note && <p className="mt-1 text-xs text-text-2">{entry.note}</p>}
        {hasDiff && (
          <div className="mt-1.5">
            <Button size="xs" variant="link" onClick={() => setOpen((o) => !o)} iconRight={open ? <ChevronUp /> : <ChevronDown />}>
              {open ? t('adminA.audit.hideChanges') : t('adminA.audit.showChanges')}
            </Button>
            {open && (
              <div className="mt-1.5">
                <Diff before={entry.before} after={entry.after} />
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function AuditTrail({ title, initial = 20, compact, className, emptyText, ...filter }: AuditTrailProps) {
  const { t } = useT();
  const fmt = useFmt();
  const entries = useAudit(filter);
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? entries : entries.slice(0, initial);
  return (
    <Card padding="md" className={cn('flex flex-col', className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
          <History className="size-4 text-text-3" aria-hidden />
          {title ?? t('adminA.audit.title')}
        </h3>
        <Badge tone="neutral" size="sm" className="tabular">
          {fmt.num(entries.length)}
        </Badge>
      </div>
      {entries.length === 0 ? (
        <EmptyState size="sm" title={emptyText ?? t('adminA.audit.empty')} description={t('adminA.audit.emptyHint')} />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {visible.map((e) => (
              <AuditEntryRow key={e.id} entry={e} compact={compact} />
            ))}
          </ul>
          {entries.length > initial && (
            <Button size="sm" variant="ghost" className="mt-2 self-start" onClick={() => setExpanded((x) => !x)}>
              {expanded ? t('common.showLess') : t('common.showMore')}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
