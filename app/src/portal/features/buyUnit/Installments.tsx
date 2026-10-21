import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { Badge, Button, ProgressBar, Table, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { usePlatform, type PermanentPurchase } from '@/data';
import { StatusChip } from '@/portal/features/shared';
import { useFmt } from '@/portal/lib/dataAdapterB';

type Inst = PermanentPurchase['installments'][number] & { index: number };

export function Installments({ purchase }: { purchase: PermanentPurchase }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const rows: Inst[] = purchase.installments.map((i, index) => ({ ...i, index }));
  const bookingPaid = purchase.paidToDate > 0;
  const now = Date.now();
  const columns: Column<Inst>[] = [
    { key: 'n', header: '#', cell: (r) => <span className="tabular">{fmt.num(r.index + 1)}</span>, width: 48 },
    { key: 'dueAt', header: t('paperwork.dueAt'), cell: (r) => <span className={r.paidAt || new Date(r.dueAt).getTime() > now ? '' : 'text-danger'}>{fmt.date(r.dueAt)}</span> },
    { key: 'amount', header: t('payments.amount'), align: 'right', numeric: true, cell: (r) => fmt.money(r.amount) },
    {
      key: 'status',
      header: t('portalB.orders.status'),
      cell: (r) => {
        const p = r.paymentId ? s.payments[r.paymentId] : undefined;
        if (r.paidAt) return <StatusChip status="paid" size="sm" />;
        if (p) return <StatusChip status={p.status} size="sm" />;
        return new Date(r.dueAt).getTime() < now ? <Badge tone="danger" size="sm">{t('portalB.buyUnit.overdue')}</Badge> : <Badge tone="neutral" size="sm">{t('portalB.buyUnit.upcoming')}</Badge>;
      },
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      cell: (r) => {
        const p = r.paymentId ? s.payments[r.paymentId] : undefined;
        if (r.paidAt) return null;
        if (p) return <Link to={`/payments/${p.id}`}><Button size="xs" variant="ghost">{t('common.view')}</Button></Link>;
        if (purchase.status === 'cancelled') return null;
        return <Link to={`/payments/${purchase.id}?installment=${r.index}`}><Button size="xs" icon={<CreditCard />}>{t('payments.payNow')}</Button></Link>;
      },
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <ProgressBar value={(purchase.paidToDate / purchase.price) * 100} label={t('paperwork.paidToDate')} showValue />
      <p className="text-xs text-text-3 tabular">{fmt.money(purchase.paidToDate)} / {fmt.money(purchase.price)}</p>
      {!bookingPaid && purchase.status !== 'cancelled' && (
        <div className="flex flex-col gap-2 rounded-lg border border-warn/40 bg-warn-soft/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-text">{t('portalB.buyUnit.bookingDue')}</p>
            <p className="text-xs text-text-2">{t('portalB.buyUnit.bookingDueHint', { amount: fmt.money(500_000) })}</p>
          </div>
          <Link to={`/payments/${purchase.id}`}><Button size="sm" icon={<CreditCard />}>{t('portalB.buyUnit.payBooking')}</Button></Link>
        </div>
      )}
      <Table columns={columns} rows={rows} rowKey={(r) => String(r.index)} dense caption={t('paperwork.installments')} />
      <p className="text-xs text-text-3">{t('portalB.buyUnit.instNote')}</p>
    </div>
  );
}
