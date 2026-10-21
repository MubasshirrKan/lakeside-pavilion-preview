// Paperwork board: every permanent purchase with progress, overdue steps and assignee.

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Checkbox, KpiTile, ProgressBar, Select, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { purchaseProgress, usePlatform, type ID, type PermanentPurchase } from '@/data';
import { PageGate, QueueTable, StatusChip, displayName, isOverdue, useFmt, useStaffList, propertyLabel } from '../sharedB';

interface BoardRow {
  purchase: PermanentPurchase;
  buyer: string;
  property: string;
  pct: number;
  done: number;
  total: number;
  overdue: number;
  current?: PermanentPurchase['steps'][number];
  assigneeId?: ID;
  awaitingOffice: number;
}

const STATUSES: PermanentPurchase['status'][] = ['booked', 'in_progress', 'registered', 'handed_over', 'cancelled'];

export function PaperworkBoard() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const navigate = useNavigate();
  const s = usePlatform();
  const staff = useStaffList();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | PermanentPurchase['status']>('');
  const [assignee, setAssignee] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const rows = useMemo<BoardRow[]>(() => {
    return Object.values(s.purchases).map((p) => {
      const prog = purchaseProgress(p);
      const overdue = p.steps.filter((st) => isOverdue(st.dueAt, st.status === 'done')).length;
      const awaitingOffice = p.steps.filter((st) => st.status === 'awaiting_admin').length;
      return { purchase: p, buyer: displayName(s.users[p.userId], lang), property: propertyLabel(s.properties[p.propertyId], lang), pct: prog.pct, done: prog.done, total: prog.total, overdue, current: prog.current, assigneeId: prog.current?.assigneeId, awaitingOffice };
    });
  }, [s.purchases, s.users, s.properties, lang]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => (!status || r.purchase.status === status) && (!assignee || r.assigneeId === assignee) && (!overdueOnly || r.overdue > 0) && (!needle || r.buyer.toLowerCase().includes(needle) || r.purchase.unitLabel.toLowerCase().includes(needle) || r.property.toLowerCase().includes(needle) || r.purchase.id.includes(needle)));
  }, [rows, q, status, assignee, overdueOnly]);

  const kpis = useMemo(() => ({
    total: rows.length,
    active: rows.filter((r) => r.purchase.status === 'booked' || r.purchase.status === 'in_progress').length,
    overdue: rows.reduce((a, r) => a + r.overdue, 0),
    awaiting: rows.reduce((a, r) => a + r.awaitingOffice, 0),
    value: rows.filter((r) => r.purchase.status !== 'cancelled').reduce((a, r) => a + r.purchase.price, 0),
  }), [rows]);

  const columns: Column<BoardRow>[] = [
    {
      key: 'buyer',
      header: t('adminB.paperwork.col.buyer'),
      sortable: true,
      sortValue: (r) => r.buyer,
      cell: (r) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-text">{r.buyer}</span>
          <span className="truncate text-2xs text-text-3">{r.purchase.unitLabel}</span>
        </div>
      ),
    },
    { key: 'property', header: t('adminB.paperwork.col.property'), hideBelow: 'lg', cell: (r) => r.property },
    { key: 'status', header: t('adminB.paperwork.col.status'), cell: (r) => <StatusChip status={r.purchase.status} size="sm" /> },
    {
      key: 'progress',
      header: t('adminB.paperwork.col.progress'),
      sortable: true,
      sortValue: (r) => r.pct,
      cell: (r) => (
        <div className="flex min-w-32 flex-col gap-1">
          <ProgressBar size="sm" value={r.pct} tone={r.pct === 100 ? 'success' : 'brand'} />
          <span className="text-2xs text-text-3">{t('adminB.paperwork.stepsDone', { done: fmt.num(r.done), total: fmt.num(r.total) })}</span>
        </div>
      ),
    },
    {
      key: 'current',
      header: t('adminB.paperwork.col.currentStep'),
      hideBelow: 'md',
      cell: (r) => (r.current ? <span className="text-xs">{lang === 'bn' && r.current.titleBn ? r.current.titleBn : r.current.title}</span> : <span className="text-xs text-text-3">—</span>),
    },
    {
      key: 'overdue',
      header: t('adminB.paperwork.col.overdue'),
      align: 'center',
      sortable: true,
      sortValue: (r) => r.overdue,
      cell: (r) =>
        r.overdue ? (
          <Badge tone="danger" size="sm" icon={<AlertTriangle />} className="tabular">
            {fmt.num(r.overdue)}
          </Badge>
        ) : (
          <span className="text-xs text-text-3">0</span>
        ),
    },
    { key: 'assignee', header: t('adminB.paperwork.col.assignee'), hideBelow: 'sm', cell: (r) => (r.assigneeId ? displayName(s.staff[r.assigneeId], lang) : <span className="text-text-3">{t('adminB.paperwork.unassigned')}</span>) },
    {
      key: 'paid',
      header: t('adminB.paperwork.col.paid'),
      hideBelow: 'lg',
      align: 'right',
      numeric: true,
      cell: (r) => (
        <div className="flex flex-col items-end">
          <span className="tabular">{fmt.money(r.purchase.paidToDate, { short: true })}</span>
          <span className="tabular text-2xs text-text-3">{t('common.of')} {fmt.money(r.purchase.price, { short: true })}</span>
        </div>
      ),
    },
  ];

  return (
    <PageGate permission={['paperwork.manage', 'owner.manage']} title={t('admin.paperwork')}>
      <PageHeader title={t('admin.paperwork')} subtitle={t('adminB.paperwork.subtitle')} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t('adminB.paperwork.kpi.total')} value={fmt.num(kpis.total)} icon={<ClipboardCheck />} size="sm" hint={t('adminB.paperwork.kpi.value', { value: fmt.money(kpis.value, { short: true }) })} />
        <KpiTile label={t('adminB.paperwork.kpi.active')} value={fmt.num(kpis.active)} size="sm" />
        <KpiTile label={t('adminB.paperwork.kpi.overdue')} value={fmt.num(kpis.overdue)} size="sm" />
        <KpiTile label={t('adminB.paperwork.kpi.awaiting')} value={fmt.num(kpis.awaiting)} size="sm" />
      </div>
      <QueueTable<BoardRow>
        title={t('adminB.paperwork.board')}
        rows={filtered}
        columns={columns}
        rowKey={(r) => r.purchase.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminB.paperwork.search') }}
        filters={
          <>
            <Select size="sm" aria-label={t('adminB.paperwork.col.status')} value={status} onChange={(v) => setStatus(v as '' | PermanentPurchase['status'])} options={[{ value: '', label: t('common.all') }, ...STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))]} />
            <Select size="sm" aria-label={t('adminB.paperwork.col.assignee')} value={assignee} onChange={setAssignee} options={[{ value: '', label: t('adminB.paperwork.anyAssignee') }, ...staff.map((u) => ({ value: u.id, label: displayName(u, lang) }))]} />
            <Checkbox label={t('adminB.paperwork.overdueOnly')} checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          </>
        }
        onRowClick={(r) => navigate(`/admin/paperwork/${r.purchase.id}`)}
        defaultSort={{ key: 'overdue', direction: 'desc' }}
        emptyTitle={t('adminB.paperwork.empty')}
        emptyDescription={t('adminB.paperwork.emptyHint')}
      />
    </PageGate>
  );
}
