import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KpiTile } from '@/components/ui/KpiTile';
import { PillNav } from '@/components/ui/PillNav';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Table, type Column } from '@/components/ui/Table';
import { useT } from '@/i18n/useT';
import { CHARGE_TONE, OwnerNav, PayChargeModal } from '@/portal/features/owner/OwnerParts';
import { useOwnerData, type ChargeRow, type ChargeStatus } from '@/portal/features/owner/useOwner';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

type Filter = 'all' | ChargeStatus;

export default function OwnerServiceChargesPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const { charges } = useOwnerData(user?.id);
  const [filter, setFilter] = useState<Filter>('all');
  const [paying, setPaying] = useState<ChargeRow | null>(null);

  const rows = useMemo(() => charges.filter((c) => filter === 'all' || c.status === filter), [charges, filter]);
  const outstanding = charges.filter((c) => c.status === 'due' || c.status === 'overdue').reduce((a, c) => a + c.amount, 0);
  const verifying = charges.filter((c) => c.status === 'verifying').reduce((a, c) => a + c.amount, 0);
  const next = charges.filter((c) => c.status === 'due' || c.status === 'overdue').sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const count = (s: ChargeStatus) => charges.filter((c) => c.status === s).length;

  const cols: Column<ChargeRow>[] = [
    { key: 'unit', header: t('portalC.owner.unit'), cell: (r) => <Link to={`/owner/units/${r.unit.id}`} className="font-medium">{r.unit.unitLabel}</Link>, hideBelow: 'md' },
    { key: 'period', header: t('portalC.owner.period'), cell: (r) => <span className="font-medium">{fmt.digits(r.period)}</span>, sortable: true, sortValue: (r) => r.period },
    { key: 'amount', header: t('payments.amount'), align: 'right', numeric: true, cell: (r) => fmt.money(r.amount), sortable: true, sortValue: (r) => r.amount },
    { key: 'dueAt', header: t('portalC.owner.due'), cell: (r) => fmt.date(r.dueAt), sortable: true, sortValue: (r) => r.dueAt, hideBelow: 'sm' },
    { key: 'status', header: t('portalC.owner.status'), cell: (r) => <Badge tone={CHARGE_TONE[r.status]} size="sm">{t(`portalC.owner.chargeStatus.${r.status}`)}</Badge> },
    {
      key: 'act',
      header: '',
      align: 'right',
      cell: (r) =>
        r.status === 'due' || r.status === 'overdue' ? (
          <Button size="xs" onClick={() => setPaying(r)}>
            {t('payments.payNow')}
          </Button>
        ) : r.status === 'verifying' && r.paymentId ? (
          <Link to={`/payments/${r.paymentId}`} className="text-xs font-medium">
            {t('common.view')}
          </Link>
        ) : r.paidAt ? (
          <span className="text-xs text-text-3">{fmt.date(r.paidAt, 'short')}</span>
        ) : null,
    },
  ];

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.serviceCharges')} />
        <div className="grid gap-4 sm:grid-cols-3" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.serviceCharges')} subtitle={t('portalC.owner.chargesSubtitle')}>
        <OwnerNav />
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <KpiTile label={t('portalC.owner.outstanding')} value={fmt.money(outstanding)} icon={<Receipt />} tone={outstanding ? 'brand' : 'default'} hint={next ? t('portalC.owner.dueOn', { date: fmt.date(next.dueAt) }) : t('portalC.owner.noCharge')} />
        <KpiTile label={t('portalC.owner.chargeStatus.verifying')} value={fmt.money(verifying)} hint={t('payments.awaitingHint')} />
        <KpiTile label={t('portalC.owner.paidThisYear')} value={fmt.money(charges.filter((c) => c.status === 'paid' && c.period.startsWith(String(new Date().getFullYear()))).reduce((a, c) => a + c.amount, 0))} />
      </div>
      <Card padding="none">
        <div className="px-4 pt-4 sm:px-5">
          <PillNav
            aria-label={t('common.filter')}
            size="sm"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: t('common.all'), count: charges.length },
              { value: 'due', label: t('portalC.owner.chargeStatus.due'), count: count('due') },
              { value: 'overdue', label: t('portalC.owner.chargeStatus.overdue'), count: count('overdue') },
              { value: 'verifying', label: t('portalC.owner.chargeStatus.verifying'), count: count('verifying') },
              { value: 'paid', label: t('portalC.owner.chargeStatus.paid'), count: count('paid') },
            ]}
          />
        </div>
        <Table className="mt-3" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={12} emptyTitle={t('portalC.owner.noCharges')} emptyDescription={t('portalC.owner.noChargesHint')} emptyIcon={<Receipt />} />
      </Card>
      <PayChargeModal charge={paying} user={user} onClose={() => setPaying(null)} />
    </>
  );
}
