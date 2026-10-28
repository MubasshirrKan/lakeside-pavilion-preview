import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, PillNav, Table, Tabs, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { selectOrders, usePlatform, useReady, type Order, type OrderStatus } from '@/data';
import { PageLoading, StatusChip } from '@/portal/features/shared';
import { propertyName, useFmt, usePortalUser } from '@/portal/lib/dataAdapterB';

type StatusFilter = 'all' | OrderStatus;
type SideFilter = 'all' | 'buy' | 'sell';

export default function OrdersPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [side, setSide] = useState<SideFilter>('all');

  const all = useMemo(() => (userId ? selectOrders(s, userId) : []), [s, userId]);
  const rows = all.filter((o) => (status === 'all' || o.status === status) && (side === 'all' || o.side === side));
  const count = (st: OrderStatus) => all.filter((o) => o.status === st).length;

  const columns: Column<Order>[] = [
    { key: 'id', header: t('portalB.orders.order'), cell: (o) => <span className="font-mono text-xs text-text-2">{o.id}</span>, hideBelow: 'md' },
    { key: 'createdAt', header: t('portalB.orders.date'), sortable: true, cell: (o) => <span className="whitespace-nowrap">{fmt.date(o.createdAt)}</span> },
    { key: 'side', header: t('portalB.orders.side'), cell: (o) => <Badge tone={o.side === 'buy' ? 'success' : 'accent'} size="sm">{o.side === 'buy' ? t('trading.buy') : t('trading.sellBack')}</Badge> },
    {
      key: 'lines',
      header: t('portalB.trade.property'),
      cell: (o) => (
        <div className="min-w-0">
          {o.lines.map((l) => (
            <p key={l.propertyId + (l.lotId ?? '')} className="truncate text-sm">
              {propertyName(s.properties[l.propertyId], lang)} <span className="text-text-3 tabular">× {fmt.num(l.shares)}</span>
            </p>
          ))}
        </div>
      ),
    },
    { key: 'total', header: t('trading.total'), align: 'right', numeric: true, sortable: true, cell: (o) => fmt.money(o.total) },
    { key: 'status', header: t('portalB.orders.status'), cell: (o) => <StatusChip status={o.status} size="sm" /> },
    {
      key: 'action',
      header: '',
      align: 'right',
      cell: (o) =>
        o.status === 'pending_payment' ? (
          <Link to={`/payments/${o.id}`} onClick={(e) => e.stopPropagation()}>
            <Button size="xs">{t('payments.payNow')}</Button>
          </Link>
        ) : null,
    },
  ];

  if (!ready) return <PageLoading />;

  return (
    <>
      <PageHeader title={t('nav.orders')} subtitle={t('portalB.orders.subtitle')} compact>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <PillNav<StatusFilter>
            size="sm"
            aria-label={t('common.filter')}
            value={status}
            onChange={setStatus}
            items={[
              { value: 'all', label: t('common.all'), count: all.length },
              { value: 'pending_payment', label: t('status.pending_payment'), count: count('pending_payment') },
              { value: 'verifying', label: t('status.verifying'), count: count('verifying') },
              { value: 'confirmed', label: t('status.confirmed'), count: count('confirmed') },
              { value: 'rejected', label: t('status.rejected'), count: count('rejected') },
              { value: 'cancelled', label: t('status.cancelled'), count: count('cancelled') },
            ]}
          />
          <Tabs<SideFilter>
            variant="segmented"
            size="sm"
            aria-label={t('portalB.orders.side')}
            value={side}
            onChange={setSide}
            items={[
              { value: 'all', label: t('common.all') },
              { value: 'buy', label: t('trading.buy') },
              { value: 'sell', label: t('trading.sellBack') },
            ]}
          />
        </div>
      </PageHeader>
      <Table
        columns={columns}
        rows={rows}
        rowKey={(o) => o.id}
        onRowClick={(o) => navigate(`/orders/${o.id}`)}
        defaultSort={{ key: 'createdAt', direction: 'desc' }}
        pageSize={12}
        emptyIcon={<ClipboardList />}
        emptyTitle={t('portalB.orders.empty')}
        emptyDescription={t('portalB.orders.emptyHint')}
        emptyAction={
          <Link to="/market">
            <Button size="sm">{t('nav.market')}</Button>
          </Link>
        }
        caption={t('nav.orders')}
      />
    </>
  );
}
