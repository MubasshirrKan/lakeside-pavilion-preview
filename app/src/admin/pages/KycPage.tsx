import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, UserCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Checkbox, Select, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { kyc as kycActions, selectKycQueue, usePlatform, useReady, type KycLevel, type User } from '@/data';
import { AgeBadge, Flag, PageLoading, QueueTable, RoleGate, StatusChip, personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';

type StatusFilter = 'all' | 'submitted' | 'under_review';
type LevelFilter = 'all' | '1' | '2';

function riskTone(score?: number): 'success' | 'warn' | 'danger' | 'neutral' {
  if (score === undefined) return 'neutral';
  if (score >= 7) return 'danger';
  if (score >= 5) return 'warn';
  return 'success';
}

export default function KycPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const navigate = useNavigate();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [pepOnly, setPepOnly] = useState(false);
  const [nrbOnly, setNrbOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);

  const queue = useMemo(() => selectKycQueue(s), [s]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return queue.filter((u) => {
      if (status !== 'all' && u.kyc.status !== status) return false;
      if (level !== 'all' && String(u.kyc.level) !== level) return false;
      if (pepOnly && !u.kyc.pep) return false;
      if (nrbOnly && !u.isNrb) return false;
      if (mineOnly && u.kyc.reviewerId !== staffId) return false;
      if (needle && !(u.name.toLowerCase().includes(needle) || u.phone.includes(needle) || u.email.toLowerCase().includes(needle) || (u.kyc.idNumber ?? '').includes(needle))) return false;
      return true;
    });
  }, [queue, q, status, level, pepOnly, nrbOnly, mineOnly, staffId]);

  const allowed = can('kyc.review');
  const mine = queue.filter((u) => u.kyc.status === 'under_review' && u.kyc.reviewerId === staffId).length;

  const assign = (u: User) => {
    if (!staffId) return;
    const data = run(kycActions.startKycReview(staffId, u.id), { title: t('adminA.kyc.assignedToast', { name: u.name }) });
    if (data) navigate(`/admin/kyc/${u.id}`);
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: t('adminA.shared.investor'),
      sortable: true,
      sortValue: (u) => u.name,
      cell: (u) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={u.name} src={u.avatarUrl} size="sm" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-text">{lang === 'bn' && u.nameBn ? u.nameBn : u.name}</span>
            <span className="block truncate font-mono text-xs text-text-3">{u.phone}</span>
          </span>
        </span>
      ),
    },
    { key: 'level', header: t('adminA.shared.kycLevel'), sortable: true, sortValue: (u) => u.kyc.level, cell: (u) => <Badge tone={u.kyc.level === 2 ? 'brand' : 'neutral'} size="sm">{t(`kyc.level${u.kyc.level as KycLevel}`)}</Badge> },
    { key: 'submitted', header: t('adminA.shared.submittedAt'), hideBelow: 'md', sortable: true, sortValue: (u) => u.kyc.submittedAt ?? u.createdAt, cell: (u) => <span className="text-text-2">{fmt.dateTime(u.kyc.submittedAt ?? u.createdAt)}</span> },
    { key: 'risk', header: t('adminA.shared.riskScore'), align: 'center', sortable: true, sortValue: (u) => u.kyc.riskScore ?? -1, cell: (u) => <Badge tone={riskTone(u.kyc.riskScore)} size="sm" className="tabular">{u.kyc.riskScore !== undefined ? fmt.num(u.kyc.riskScore) : '—'}</Badge> },
    {
      key: 'flags',
      header: t('adminA.shared.flags'),
      hideBelow: 'sm',
      cell: (u) => (
        <span className="flex flex-wrap gap-1">
          <Flag on={u.kyc.pep} label={t('adminA.shared.pep')} tone="danger" />
          <Flag on={u.isNrb} label={t('adminA.shared.nrb')} tone="info" />
        </span>
      ),
    },
    { key: 'age', header: t('adminA.shared.waiting'), sortable: true, sortValue: (u) => u.kyc.submittedAt ?? u.createdAt, cell: (u) => <AgeBadge since={u.kyc.submittedAt ?? u.createdAt} warnHours={24} slaHours={48} /> },
    {
      key: 'status',
      header: t('adminA.shared.status'),
      hideBelow: 'lg',
      sortable: true,
      sortValue: (u) => u.kyc.status,
      cell: (u) => (
        <span className="flex flex-col gap-0.5">
          <StatusChip status={u.kyc.status} size="sm" />
          {u.kyc.status === 'under_review' && u.kyc.reviewerId && <span className="text-2xs text-text-3">{u.kyc.reviewerId === staffId ? t('adminA.kyc.assignedToYou') : personName(s, u.kyc.reviewerId, lang)}</span>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (u) => (
        <span className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {allowed && u.kyc.status === 'submitted' && (
            <Button size="xs" variant="secondary" icon={<UserCheck />} onClick={() => assign(u)}>
              {t('adminA.kyc.assignToMe')}
            </Button>
          )}
          <Button size="xs" variant={u.kyc.status === 'under_review' ? 'primary' : 'ghost'} icon={<Eye />} onClick={() => navigate(`/admin/kyc/${u.id}`)}>
            {t('adminA.kyc.review')}
          </Button>
        </span>
      ),
    },
  ];

  if (!ready) return <PageLoading />;

  return (
    <>
      <PageHeader
        title={t('admin.kyc')}
        subtitle={t('adminA.kyc.subtitle')}
        meta={<Badge tone="brand" className="tabular">{fmt.num(queue.length)}</Badge>}
        actions={
          mine > 0 ? (
            <Button size="sm" variant="secondary" onClick={() => setMineOnly((m) => !m)}>
              {mineOnly ? t('adminA.kyc.showAll') : t('adminA.kyc.mine', { count: fmt.num(mine) })}
            </Button>
          ) : undefined
        }
      />
      <RoleGate permission="kyc.review" className="mb-4">{null}</RoleGate>
      <QueueTable<User>
        rows={rows}
        columns={columns}
        rowKey={(u) => u.id}
        title={t('adminA.kyc.queue')}
        count={rows.length}
        search={{ value: q, onChange: setQ, placeholder: t('adminA.kyc.searchPlaceholder') }}
        filters={
          <>
            <Select size="sm" label={t('adminA.shared.status')} value={status} onChange={(v) => setStatus(v as StatusFilter)} options={[{ value: 'all', label: t('common.all') }, { value: 'submitted', label: t('status.submitted') }, { value: 'under_review', label: t('status.under_review') }]} wrapperClassName="w-40" />
            <Select size="sm" label={t('adminA.shared.kycLevel')} value={level} onChange={(v) => setLevel(v as LevelFilter)} options={[{ value: 'all', label: t('common.all') }, { value: '1', label: t('kyc.level1') }, { value: '2', label: t('kyc.level2') }]} wrapperClassName="w-40" />
            <div className="flex items-center gap-4 pb-2">
              <Checkbox label={t('adminA.kyc.pepOnly')} checked={pepOnly} onChange={(e) => setPepOnly(e.target.checked)} />
              <Checkbox label={t('adminA.kyc.nrbOnly')} checked={nrbOnly} onChange={(e) => setNrbOnly(e.target.checked)} />
              <Checkbox label={t('adminA.kyc.mineOnly')} checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
            </div>
          </>
        }
        onRowClick={(u) => navigate(`/admin/kyc/${u.id}`)}
        emptyTitle={t('adminA.kyc.empty')}
        emptyDescription={t('adminA.kyc.emptyHint')}
        caption={t('admin.kyc')}
        defaultSort={{ key: 'submitted', direction: 'asc' }}
      />
    </>
  );
}
