import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Ban, CreditCard } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, ConfirmModal, Countdown, EmptyState, StatGrid } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, orders, trading, usePlatform, useReady } from '@/data';
import { CounterpartyNote, LotStateBadge, PageLoading, Row, StatusChip } from '@/portal/features/shared';
import { OrderTimeline } from '@/portal/features/orders/OrderTimeline';
import { coolOff, propertyName, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const run = useRunAction();
  const [confirm, setConfirm] = useState(false);

  if (!ready) return <PageLoading />;
  const order = id ? s.orders[id] : undefined;
  if (!order || order.userId !== userId) {
    return (
      <>
        <PageHeader title={t('nav.orders')} compact breadcrumbs={[{ label: t('nav.orders'), to: '/orders' }, { label: id ?? '' }]} />
        <EmptyState title={t('portalB.orders.notFound')} action={<Link to="/orders"><Button size="sm" variant="secondary">{t('nav.orders')}</Button></Link>} />
      </>
    );
  }

  const rules = currentShareRules(s);
  const payment = order.paymentId ? s.payments[order.paymentId] : undefined;
  const co = coolOff(order, rules);
  const isSell = order.side === 'sell';
  const canCancel = (order.status === 'pending_payment' && co.within) || (isSell && order.status === 'verifying');
  const shares = order.lines.reduce((a, l) => a + l.shares, 0);

  const cancel = () => {
    if (!userId) return;
    const res = isSell ? trading.cancelSellBack(userId, order.id) : orders.cancelOrder(userId, order.id);
    run(res, { title: t('portalB.orders.cancelled') });
    setConfirm(false);
  };

  return (
    <>
      <PageHeader
        title={isSell ? t('portalB.orders.sellTitle') : t('portalB.orders.buyTitle')}
        meta={<StatusChip status={order.status} />}
        subtitle={<span className="font-mono text-xs">{order.id}</span>}
        breadcrumbs={[{ label: t('nav.orders'), to: '/orders' }, { label: order.id }]}
        compact
        actions={
          <>
            {order.status === 'pending_payment' && (
              <Link to={`/payments/${order.id}`}>
                <Button icon={<CreditCard />}>{t('payments.payNow')}</Button>
              </Link>
            )}
            {payment && (
              <Link to={`/payments/${payment.id}`}>
                <Button variant="secondary" iconRight={<ArrowRight />}>{t('portalB.orders.viewPayment')}</Button>
              </Link>
            )}
            {canCancel && (
              <Button variant="ghost" icon={<Ban />} onClick={() => setConfirm(true)}>
                {isSell ? t('portalB.orders.withdraw') : t('common.cancel')}
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="flex flex-col gap-4">
          <StatGrid
            columns={4}
            size="sm"
            items={[
              { label: t('trading.shares'), value: fmt.num(shares) },
              { label: t('trading.subtotal'), value: fmt.money(order.subtotal) },
              { label: isSell ? t('trading.penalty') : t('trading.fees'), value: fmt.money(isSell ? order.penalties : order.fees) },
              { label: isSell ? t('portalB.trade.netProceeds') : t('trading.total'), value: fmt.money(order.total), tone: 'brand' },
            ]}
          />
          <Card padding="md">
            <h2 className="mb-3 font-display text-base font-semibold text-text">{t('portalB.orders.lines')}</h2>
            <ul className="divide-y divide-line">
              {order.lines.map((l) => {
                const lot = l.lotId ? s.lots[l.lotId] : undefined;
                return (
                  <li key={l.propertyId + (l.lotId ?? '')} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-text">{propertyName(s.properties[l.propertyId], lang)}</p>
                      <p className="text-xs text-text-3 tabular">
                        {fmt.num(l.shares)} × {fmt.money(l.unitPrice)}
                        {lot && <> · {t('portalB.orders.lotRef')} <span className="font-mono">{lot.id}</span></>}
                        {isSell && <> · <LotStateBadge state={(l.penaltyPct ?? 0) > 0 ? 'penalty' : 'free'} penaltyPct={l.penaltyPct ?? 0} size="sm" /></>}
                      </p>
                    </div>
                    <div className="text-right tabular">
                      <p className="text-sm font-semibold text-text">{fmt.money(l.shares * l.unitPrice)}</p>
                      {l.penaltyAmount ? <p className="text-xs text-warn">{t('trading.penalty')} {fmt.pct(l.penaltyPct ?? 0, 1)} · −{fmt.money(l.penaltyAmount)}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3">
              <Row label={t('trading.subtotal')} value={fmt.money(order.subtotal)} />
              {!isSell && <Row label={t('trading.fees')} value={fmt.money(order.fees)} />}
              {isSell && <Row label={t('trading.penalty')} value={`− ${fmt.money(order.penalties)}`} />}
              <Row label={t('trading.total')} value={fmt.money(order.total)} strong />
            </dl>
            {order.hardshipOverride && <Badge tone="warn" className="mt-3">{t('portalB.orders.hardshipFlag')}</Badge>}
          </Card>
          <CounterpartyNote />
        </div>
        <div className="flex flex-col gap-4">
          <Card padding="md">
            <h2 className="mb-4 font-display text-base font-semibold text-text">{t('portalB.orders.timeline')}</h2>
            <OrderTimeline order={order} payment={payment} />
          </Card>
          {order.status === 'pending_payment' && (
            <Card padding="md" tone={co.within ? 'brand' : 'muted'}>
              <p className="text-sm font-medium text-text">{co.within ? t('portalB.orders.coolOffOpen') : t('portalB.orders.coolOffClosed')}</p>
              <p className="mt-1 text-xs text-text-2">{co.within ? t('portalB.orders.coolOffHint', { hours: rules.coolOffHours }) : t('portalB.orders.coolOffClosedHint')}</p>
              {co.within && <Countdown to={co.expiresAt} units="full" className="mt-2" size="sm" />}
            </Card>
          )}
          {payment && (
            <Card padding="md">
              <h3 className="mb-2 text-sm font-semibold text-text">{t('nav.payments')}</h3>
              <dl className="flex flex-col gap-1.5">
                <Row label={t('payments.method')} value={t(`payments.methods.${payment.method}`)} />
                <Row label={t('payments.amount')} value={fmt.money(payment.amount)} />
                {payment.reference && <Row label={t('payments.reference')} value={<span className="font-mono text-xs">{payment.reference}</span>} />}
                <Row label={t('portalB.orders.status')} value={<StatusChip status={payment.status} size="sm" />} />
              </dl>
            </Card>
          )}
        </div>
      </div>
      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={cancel}
        title={isSell ? t('portalB.orders.withdrawTitle') : t('portalB.orders.cancelTitle')}
        description={isSell ? t('portalB.orders.withdrawHint') : t('portalB.orders.cancelHint')}
        danger
      />
    </>
  );
}
