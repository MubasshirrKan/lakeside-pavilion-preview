import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCart, ArrowRight } from 'lucide-react';
import { Button, NumberField, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, maturityDate, orderFee, orders, settingsOf, usePlatform, type Property } from '@/data';
import { RiskNote, Row, TradingGate } from '@/portal/features/shared';
import { holdingsCap, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

export function BuyTicket({ property }: { property: Property }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { userId, canTrade } = usePortalUser();
  const run = useRunAction();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'shares' | 'amount'>('shares');
  const [shares, setShares] = useState<number | null>(property.minShares);
  const [amount, setAmount] = useState<number | null>(property.minShares * property.sharePrice);
  const [busy, setBusy] = useState(false);

  const settings = settingsOf(s);
  const rules = currentShareRules(s);
  const cap = useMemo(() => holdingsCap(s, userId, property), [s, userId, property]);
  const qty = mode === 'shares' ? (shares ?? 0) : Math.floor((amount ?? 0) / property.sharePrice);
  const subtotal = qty * property.sharePrice;
  const fee = orderFee(subtotal, settings);
  const total = subtotal + fee;
  const maturesAt = maturityDate(new Date().toISOString(), rules);

  let error: string | undefined;
  if (qty > 0 && qty < property.minShares) error = t('trading.minShares', { n: property.minShares });
  else if (qty > property.sharesAvailable) error = t('portalB.trade.onlyAvailable', { n: fmt.num(property.sharesAvailable) });
  else if (qty > cap.remaining) error = t('portalB.trade.capExceeded', { cap: fmt.num(cap.cap), held: fmt.num(cap.held + cap.pending) });

  const disabled = !canTrade || property.tradingFrozen || property.status === 'sold_out' || qty <= 0 || !!error;

  const addToCart = async (goToCart: boolean) => {
    if (!userId) return;
    setBusy(true);
    const res = run(orders.addToCart(userId, property.id, qty), { title: t('portalB.cart.added'), description: t('portalB.cart.addedHint', { n: qty }) });
    setBusy(false);
    if (res && goToCart) navigate('/cart');
  };

  return (
    <div className="flex flex-col gap-4">
      {!canTrade && <TradingGate reason="kyc" />}
      {property.tradingFrozen && <TradingGate reason="frozen" />}
      <Tabs
        variant="segmented"
        size="sm"
        fullWidth
        aria-label={t('portalB.trade.orderBy')}
        value={mode}
        onChange={(v) => {
          setMode(v);
          if (v === 'amount') setAmount(qty * property.sharePrice);
          else setShares(qty);
        }}
        items={[
          { value: 'shares', label: t('portalB.trade.byShares') },
          { value: 'amount', label: t('portalB.trade.byAmount') },
        ]}
      />
      {mode === 'shares' ? (
        <NumberField label={t('trading.shares')} value={shares} onChange={setShares} min={0} max={Math.max(property.sharesAvailable, 0)} stepper error={error} hint={t('portalB.trade.sharesHint', { min: property.minShares, max: fmt.num(cap.remaining) })} />
      ) : (
        <NumberField label={t('payments.amount')} value={amount} onChange={setAmount} currency="BDT" min={0} step={property.sharePrice} error={error} hint={t('portalB.trade.amountHint', { n: fmt.num(qty), price: fmt.bdt(property.sharePrice) })} />
      )}
      <dl className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface-2/50 p-3">
        <Row label={t('trading.unitPrice')} value={fmt.money(property.sharePrice)} />
        <Row label={t('trading.subtotal')} value={fmt.money(subtotal)} />
        <Row label={`${t('trading.fees')} (${fmt.pct(settings.orderFeePct, 1)})`} value={fmt.money(fee)} />
        <Row label={t('trading.total')} value={fmt.money(total)} strong className="border-t border-line pt-1.5" />
        <Row label={t('portalB.trade.maturityPreview')} value={fmt.date(maturesAt, 'long')} />
        <Row label={t('portalB.trade.capRow')} value={t('portalB.trade.capValue', { held: fmt.num(cap.held + cap.pending), cap: fmt.num(cap.cap) })} />
      </dl>
      <RiskNote />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="secondary" icon={<ShoppingCart />} disabled={disabled} loading={busy} onClick={() => void addToCart(false)} fullWidth>
          {t('trading.addToCart')}
        </Button>
        <Button iconRight={<ArrowRight />} disabled={disabled} loading={busy} onClick={() => void addToCart(true)} fullWidth>
          {t('portalB.trade.buyNow')}
        </Button>
      </div>
      <p className="text-xs text-text-3">{t('portalB.trade.coolOffNote', { hours: rules.coolOffHours })}</p>
    </div>
  );
}
