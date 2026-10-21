import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, PillNav, Select, Table, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { PAYMENT_METHODS, selectOrders, selectPayments, usePlatform, useReady, type Payment, type PaymentMethod, type PaymentStatus } from '@/data';
import { PageLoading, StatusChip } from '@/portal/features/shared';
import { propertyName, useFmt, usePortalUser } from '@/portal/lib/dataAdapterB';

type StatusFilter = 'all' | PaymentStatus;

export default function PaymentsPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [method, setMethod] = useState<PaymentMethod | ''>('');

  const all = useMemo(() => (userId ? selectPayments(s, userId) : []), [s, userId]);
  const unpaid = useMemo(() => (userId ? selectOrders(s, userId).filter((o) => o.status === 'pending_payment') : []), [s, userId]);
  const rows = all.filter((p) => (status === 'all' || p.status === status) && (!method || p.method === method));
  const count = (st: PaymentStatus) => all.filter((p) => p.status === st).length;

  const describe = (p: Payment) => {
    const o = s.orders[p.orderId];
    if (o) return o.lines.map((l) => `${propertyName(s.properties[l.propertyId], lang)} × ${fmt.num(l.shares)}`).join(', ');
    const pp = s.purchases[p.orderId];
    if (pp) return `${pp.unitLabel}${p.note ? ` · ${p.note}` : ''}`;
    return p.orderId;
  };

  const columns: Column<Payment>[] = [
    { key: 'submittedAt', header: t('payments.submittedAt'), sortable: true, cell: (p) => <span className="whitespace-nowrap">{fmt.date(p.submittedAt)}</span> },
    { key: 'method', header: t('payments.method'), cell: (p) => t(`payments.methods.${p.method}`) },
    { key: 'for', header: t('portalB.payments.for'), cell: (p) => <span className="line-clamp-2 text-sm">{describe(p)}</span>, hideBelow: 'md' },
    { key: 'reference', header: t('payments.reference'), cell: (p) => <span className="font-mono text-xs text-text-2">{p.reference ?? '—'}</span>, hideBelow: 'lg' },
    { key: 'amount', header: t('payments.amount'), align: 'right', numeric: true, sortable: true, cell: (p) => fmt.money(p.amount) },
    { key: 'status', header: t('portalB.orders.status'), cell: (p) => <StatusChip status={p.status} size="sm" /> },
  ];

  if (!ready) return <PageLoading />;

  return (
    <>
      <PageHeader title={t('nav.payments')} subtitle={t('portalB.payments.subtitle')} compact>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <PillNav<StatusFilter>
            size="sm"
            aria-label={t('common.filter')}
            value={status}
            onChange={setStatus}
            items={[
              { value: 'all', label: t('common.all'), count: all.length },
              { value: 'awaiting_verification', label: t('status.awaiting_verification'), count: count('awaiting_verification') },
              { value: 'verified', label: t('status.verified'), count: count('verified') },
              { value: 'rejected', label: t('status.rejected'), count: count('rejected') },
              { value: 'refunded', label: t('status.refunded'), count: count('refunded') },
            ]}
          />
          <Select<PaymentMethod>
            size="sm"
            aria-label={t('payments.method')}
            placeholder={t('portalB.payments.allMethods')}
            value={method}
            onChange={(m) => setMethod(m)}
            options={PAYMENT_METHODS.map((m) => ({ value: m, label: t(`payments.methods.${m}`) }))}
            wrapperClassName="sm:w-56"
          />
        </div>
      </PageHeader>

      {unpaid.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-warn/40 bg-warn-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-text">{t('portalB.payments.unpaidTitle', { n: unpaid.length })}</p>
            <p className="text-xs text-text-2">{t('portalB.payments.unpaidHint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {unpaid.slice(0, 3).map((o) => (
              <Link key={o.id} to={`/payments/${o.id}`}>
                <Button size="sm" icon={<CreditCard />}>
                  {t('payments.payNow')} · {fmt.money(o.total)}
                </Button>
              </Link>
            ))}
          </div>
        </div>
      )}

      <Table
        columns={columns}
        rows={rows}
        rowKey={(p) => p.id}
        onRowClick={(p) => navigate(`/payments/${p.id}`)}
        defaultSort={{ key: 'submittedAt', direction: 'desc' }}
        pageSize={12}
        emptyIcon={<CreditCard />}
        emptyTitle={t('portalB.payments.empty')}
        emptyDescription={t('portalB.payments.emptyHint')}
        caption={t('nav.payments')}
      />
    </>
  );
}
