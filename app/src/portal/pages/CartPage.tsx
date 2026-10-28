import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingCart, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, ConfirmModal, EmptyState, NumberField } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, maturityDate, orders, previewLines, useCart, usePlatform, useReady } from '@/data';
import { CounterpartyNote, PageLoading, RiskNote, Row, TradingGate } from '@/portal/features/shared';
import { propertyName, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

export default function CartPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId, canTrade } = usePortalUser();
  const cart = useCart(userId);
  const run = useRunAction();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!ready) return <PageLoading />;

  const rules = currentShareRules(s);
  const preview = cart ? previewLines(s, cart.lines) : undefined;
  const maturesAt = maturityDate(new Date().toISOString(), rules);
  const empty = !cart || cart.lines.length === 0;

  const setQty = (propertyId: string, shares: number | null) => {
    if (!userId) return;
    run(orders.updateCartLine(userId, propertyId, shares ?? 0));
  };

  const checkout = () => {
    if (!userId) return;
    setBusy(true);
    const res = run(orders.checkout(userId), { title: t('portalB.cart.orderCreated'), description: t('portalB.cart.orderCreatedHint', { hours: rules.coolOffHours }) });
    setBusy(false);
    if (res) navigate(`/payments/${res.order.id}`);
  };

  return (
    <>
      <PageHeader
        title={t('nav.cart')}
        subtitle={t('portalB.cart.subtitle')}
        compact
        actions={
          !empty && (
            <Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => setConfirmClear(true)}>
              {t('portalB.cart.clear')}
            </Button>
          )
        }
      />
      {!canTrade && <TradingGate reason="kyc" className="mb-4" />}
      {empty ? (
        <EmptyState
          icon={<ShoppingCart />}
          title={t('portalB.cart.empty')}
          description={t('portalB.cart.emptyHint')}
          action={
            <Link to="/market">
              <Button iconRight={<ArrowRight />}>{t('nav.market')}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
          <ul className="flex flex-col gap-3">
            {preview!.lines.map((line) => {
              const warn = line.property.tradingFrozen || line.shares > line.property.sharesAvailable || line.shares < line.property.minShares;
              return (
                <li key={line.propertyId}>
                  <Card padding="md" className={warn ? 'border-warn/50' : undefined}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <Link to={`/market/${line.property.slug}`} className="font-medium text-text hover:underline">
                          {propertyName(line.property, lang)}
                        </Link>
                        <p className="mt-0.5 text-xs text-text-3">
                          {t('trading.unitPrice')}: <span className="tabular text-text">{fmt.money(line.unitPrice)}</span> · {t('portalB.cart.maturesOn', { date: fmt.date(maturesAt) })}
                        </p>
                        {line.property.tradingFrozen && <p className="mt-1 text-xs text-danger">{t('trading.frozen')}</p>}
                        {line.shares > line.property.sharesAvailable && <p className="mt-1 text-xs text-danger">{t('portalB.trade.onlyAvailable', { n: fmt.num(line.property.sharesAvailable) })}</p>}
                        {line.shares < line.property.minShares && <p className="mt-1 text-xs text-danger">{t('trading.minShares', { n: line.property.minShares })}</p>}
                      </div>
                      <div className="flex items-end gap-3 sm:flex-col sm:items-end">
                        <NumberField aria-label={t('trading.shares')} value={line.shares} onChange={(v) => setQty(line.propertyId, v)} min={0} max={line.property.sharesAvailable} stepper size="sm" wrapperClassName="w-40" />
                        <div className="text-right">
                          <p className="tabular text-base font-semibold text-text">{fmt.money(line.lineTotal)}</p>
                          <button type="button" onClick={() => setQty(line.propertyId, 0)} className="text-xs text-text-3 hover:text-danger hover:underline">
                            {t('common.remove')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
          <Card padding="md" className="h-fit lg:sticky lg:top-[calc(var(--topbar-h)+1rem)]">
            <h2 className="mb-3 font-display text-base font-semibold text-text">{t('trading.orderPreview')}</h2>
            <dl className="flex flex-col gap-1.5">
              <Row label={t('trading.subtotal')} value={fmt.money(preview!.subtotal)} />
              <Row label={`${t('trading.fees')} (${fmt.pct(preview!.feePct, 1)})`} value={fmt.money(preview!.fees)} />
              <Row label={t('trading.total')} value={fmt.money(preview!.total)} strong className="border-t border-line pt-1.5" />
            </dl>
            <CounterpartyNote className="mt-3" />
            <p className="mt-3 text-xs text-text-3">{t('portalB.cart.coolOff', { hours: rules.coolOffHours })}</p>
            <p className="mt-1 text-xs text-text-3">{t('portalB.cart.paymentNext')}</p>
            <RiskNote className="mt-2" />
            <Button className="mt-4" fullWidth iconRight={<ArrowRight />} disabled={!canTrade || preview!.warnings.length > 0} loading={busy} onClick={checkout}>
              {t('portalB.cart.checkout')}
            </Button>
            {preview!.warnings.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-xs text-danger">
                {preview!.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      <ConfirmModal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          if (userId) run(orders.clearCart(userId));
          setConfirmClear(false);
        }}
        title={t('portalB.cart.clear')}
        description={t('portalB.cart.clearHint')}
        danger
      />
    </>
  );
}
