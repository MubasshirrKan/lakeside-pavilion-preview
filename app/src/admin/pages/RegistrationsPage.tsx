import { useMemo, useState } from 'react';
import { Check, Eye } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Select, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { kyc as kycActions, selectRegistrationQueue, usePlatform, useReady, type User } from '@/data';
import { AgeBadge, Flag, PageLoading, QueueTable, RoleGate, StatusChip, personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { RegistrationDrawer } from '@/admin/features/registrations/RegistrationDrawer';

type Origin = 'all' | 'referred' | 'direct';
type Residency = 'all' | 'nrb' | 'local';

export default function RegistrationsPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const [q, setQ] = useState('');
  const [origin, setOrigin] = useState<Origin>('all');
  const [residency, setResidency] = useState<Residency>('all');
  const [kycStatus, setKycStatus] = useState<'all' | User['kyc']['status']>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const queue = useMemo(() => selectRegistrationQueue(s), [s]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return queue.filter((u) => {
      if (origin === 'referred' && !u.referredBy) return false;
      if (origin === 'direct' && u.referredBy) return false;
      if (residency === 'nrb' && !u.isNrb) return false;
      if (residency === 'local' && u.isNrb) return false;
      if (kycStatus !== 'all' && u.kyc.status !== kycStatus) return false;
      if (needle && !(u.name.toLowerCase().includes(needle) || u.phone.includes(needle) || u.email.toLowerCase().includes(needle) || u.referralCode.toLowerCase().includes(needle))) return false;
      return true;
    });
  }, [queue, q, origin, residency, kycStatus]);

  const allowed = can('registrations.review');
  const open = openId ? s.users[openId] : undefined;

  const approveOne = (u: User) => {
    if (!staffId) return;
    run(kycActions.reviewRegistration(staffId, u.id, 'approve'), { title: t('adminA.registrations.approvedToast', { name: u.name }), description: t('adminA.registrations.welcomeSent') });
  };

  const bulkApprove = (ids: string[]) => {
    if (!staffId) return;
    setBulkBusy(true);
    let okCount = 0;
    let failed = 0;
    for (const id of ids) {
      const res = kycActions.reviewRegistration(staffId, id, 'approve');
      if (res.ok) okCount++;
      else failed++;
    }
    setBulkBusy(false);
    setSelected(new Set());
    run({ ok: true, data: null }, { title: t('adminA.registrations.bulkApproved', { count: fmt.num(okCount) }), description: failed ? t('adminA.registrations.bulkFailed', { count: fmt.num(failed) }) : t('adminA.registrations.welcomeSent') });
  };

  const goNext = (current: User) => {
    const idx = rows.findIndex((r) => r.id === current.id);
    const next = rows[idx + 1] ?? rows[idx - 1];
    setOpenId(next && next.id !== current.id ? next.id : null);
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
    { key: 'email', header: t('adminA.shared.email'), hideBelow: 'lg', cell: (u) => <span className="text-text-2">{u.email}</span> },
    {
      key: 'flags',
      header: t('adminA.shared.flags'),
      hideBelow: 'md',
      cell: (u) => (
        <span className="flex flex-wrap gap-1">
          <Badge tone="neutral" size="sm">{u.country}</Badge>
          {u.isNrb && <Flag on label={t('adminA.shared.nrb')} tone="info" />}
          {u.kyc.pep && <Flag on label={t('adminA.shared.pep')} tone="danger" />}
        </span>
      ),
    },
    { key: 'kyc', header: t('adminA.shared.kycStatus'), hideBelow: 'sm', sortable: true, sortValue: (u) => u.kyc.status, cell: (u) => <StatusChip status={u.kyc.status} size="sm" /> },
    {
      key: 'referral',
      header: t('adminA.registrations.referral'),
      hideBelow: 'md',
      cell: (u) => (u.referredBy ? <span className="text-text-2">{personName(s, u.referredBy, lang)}</span> : <span className="text-text-3">{t('adminA.registrations.direct')}</span>),
    },
    { key: 'age', header: t('adminA.shared.waiting'), sortable: true, sortValue: (u) => u.createdAt, cell: (u) => <AgeBadge since={u.createdAt} warnHours={48} slaHours={96} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (u) => (
        <span className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="ghost" icon={<Eye />} onClick={() => setOpenId(u.id)}>
            {t('common.view')}
          </Button>
          {allowed && (
            <Button size="xs" variant="primary" icon={<Check />} onClick={() => approveOne(u)}>
              {t('common.approve')}
            </Button>
          )}
        </span>
      ),
    },
  ];

  if (!ready) return <PageLoading />;

  return (
    <>
      <PageHeader title={t('admin.registrations')} subtitle={t('adminA.registrations.subtitle')} meta={<Badge tone="brand" className="tabular">{fmt.num(queue.length)}</Badge>} />
      <RoleGate permission="registrations.review" className="mb-4">{null}</RoleGate>
      <QueueTable<User>
        rows={rows}
        columns={columns}
        rowKey={(u) => u.id}
        title={t('adminA.registrations.queue')}
        count={rows.length}
        search={{ value: q, onChange: setQ, placeholder: t('adminA.registrations.searchPlaceholder') }}
        filters={
          <>
            <Select size="sm" label={t('adminA.registrations.origin')} value={origin} onChange={(v) => setOrigin(v as Origin)} options={[{ value: 'all', label: t('common.all') }, { value: 'referred', label: t('adminA.registrations.referred') }, { value: 'direct', label: t('adminA.registrations.direct') }]} wrapperClassName="w-40" />
            <Select size="sm" label={t('adminA.shared.residency')} value={residency} onChange={(v) => setResidency(v as Residency)} options={[{ value: 'all', label: t('common.all') }, { value: 'local', label: t('adminA.shared.local') }, { value: 'nrb', label: t('adminA.shared.nrb') }]} wrapperClassName="w-40" />
            <Select size="sm" label={t('adminA.shared.kycStatus')} value={kycStatus} onChange={(v) => setKycStatus(v as typeof kycStatus)} options={[{ value: 'all', label: t('common.all') }, ...(['draft', 'submitted', 'under_review', 'needs_changes', 'approved', 'rejected'] as const).map((st) => ({ value: st, label: t(`status.${st}`) }))]} wrapperClassName="w-44" />
          </>
        }
        selectable={allowed}
        selected={selected}
        onSelectedChange={setSelected}
        bulkActions={(ids) => (
          <Button size="sm" variant="primary" icon={<Check />} loading={bulkBusy} onClick={() => bulkApprove(ids)}>
            {t('adminA.registrations.approveSelected', { count: fmt.num(ids.length) })}
          </Button>
        )}
        onRowClick={(u) => setOpenId(u.id)}
        selectedKey={openId}
        emptyTitle={t('adminA.registrations.empty')}
        emptyDescription={t('adminA.registrations.emptyHint')}
        caption={t('admin.registrations')}
      />
      <RegistrationDrawer user={open} open={!!open} onClose={() => setOpenId(null)} onDecided={goNext} />
    </>
  );
}
