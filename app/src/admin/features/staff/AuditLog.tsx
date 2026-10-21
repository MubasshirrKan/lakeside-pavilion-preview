// Audit log: filters (actor, action, target type, date), before/after diff, CSV export.

import { useMemo, useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, DateRangePicker, Select, type DateRange } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { usePlatform, type AuditEntry } from '@/data';
import { AuditEntryRow, PageGate, QueueTable, Stat, displayName, downloadText, rowsToCsv, useFmt, useStaffList } from '../sharedB';

export function AuditLog() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const staff = useStaffList();
  const [q, setQ] = useState('');
  const [actor, setActor] = useState('');
  const [targetType, setTargetType] = useState('');
  const [actionPrefix, setActionPrefix] = useState('');
  const [range, setRange] = useState<DateRange>({ from: null, to: null });

  const targetTypes = useMemo(() => Array.from(new Set(s.audit.map((e) => e.targetType))).sort(), [s.audit]);
  const actionGroups = useMemo(() => Array.from(new Set(s.audit.map((e) => e.action.split('.')[0]))).sort(), [s.audit]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const fromMs = range.from ? new Date(`${range.from}T00:00:00`).getTime() : undefined;
    const toMs = range.to ? new Date(`${range.to}T23:59:59`).getTime() : undefined;
    return s.audit.filter((e) => {
      if (actor && e.actorId !== actor) return false;
      if (targetType && e.targetType !== targetType) return false;
      if (actionPrefix && !e.action.startsWith(actionPrefix)) return false;
      const ms = new Date(e.at).getTime();
      if (fromMs && ms < fromMs) return false;
      if (toMs && ms > toMs) return false;
      if (needle && !(e.action.includes(needle) || e.targetId.toLowerCase().includes(needle) || (e.note ?? '').toLowerCase().includes(needle))) return false;
      return true;
    });
  }, [s.audit, q, actor, targetType, actionPrefix, range]);

  const exportCsv = () => {
    const cols = ['at', 'actor', 'actorRole', 'action', 'targetType', 'targetId', 'note', 'before', 'after'];
    const data = rows.map((e) => ({ at: e.at, actor: displayName(s.staff[e.actorId] ?? s.users[e.actorId], 'en'), actorRole: e.actorRole, action: e.action, targetType: e.targetType, targetId: e.targetId, note: e.note ?? '', before: e.before === undefined ? '' : JSON.stringify(e.before), after: e.after === undefined ? '' : JSON.stringify(e.after) }));
    downloadText(`audit-${new Date().toISOString().slice(0, 10)}.csv`, rowsToCsv(cols, data), 'text/csv;charset=utf-8');
  };

  const today = s.audit.filter((e) => new Date(e.at).toDateString() === new Date().toDateString()).length;

  return (
    <PageGate permission="audit.read" title={t('admin.audit')}>
      <PageHeader title={t('admin.audit')} subtitle={t('adminB.audit.subtitle')} actions={<Button variant="secondary" icon={<Download />} onClick={exportCsv} disabled={rows.length === 0}>{t('adminB.audit.exportCsv', { n: fmt.num(rows.length) })}</Button>} />
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('adminB.audit.total')} value={fmt.num(s.audit.length)} />
        <Stat label={t('adminB.audit.today')} value={fmt.num(today)} />
        <Stat label={t('adminB.audit.actors')} value={fmt.num(new Set(s.audit.map((e) => e.actorId)).size)} />
        <Stat label={t('adminB.audit.filtered')} value={fmt.num(rows.length)} />
      </div>
      <QueueTable<AuditEntry>
        title={t('admin.audit')}
        rows={rows}
        rowKey={(e) => e.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminB.audit.search') }}
        filters={
          <>
            <Select size="sm" aria-label={t('adminB.audit.actor')} value={actor} onChange={setActor} options={[{ value: '', label: t('adminB.audit.anyActor') }, ...staff.map((u) => ({ value: u.id, label: displayName(u, lang) }))]} />
            <Select size="sm" aria-label={t('adminB.audit.action')} value={actionPrefix} onChange={setActionPrefix} options={[{ value: '', label: t('adminB.audit.anyAction') }, ...actionGroups.map((g) => ({ value: `${g}.`, label: g }))]} />
            <Select size="sm" aria-label={t('adminB.audit.targetType')} value={targetType} onChange={setTargetType} options={[{ value: '', label: t('adminB.audit.anyTarget') }, ...targetTypes.map((x) => ({ value: x, label: x }))]} />
            <DateRangePicker size="sm" value={range} onChange={setRange} />
          </>
        }
        columns={[
          {
            key: 'entry',
            header: <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-text-3" />{t('adminB.audit.entry')}</span>,
            cell: (e) => (
              <ul className="-my-3">
                <AuditEntryRow entry={e} />
              </ul>
            ),
          },
          { key: 'target', header: t('adminB.audit.targetType'), hideBelow: 'md', width: 160, cell: (e) => <Badge tone="neutral" size="sm" variant="outline">{e.targetType}</Badge> },
        ]}
        pageSize={25}
        emptyTitle={t('adminB.audit.empty')}
      />
    </PageGate>
  );
}
