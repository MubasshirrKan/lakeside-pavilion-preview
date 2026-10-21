import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarClock, HandCoins } from 'lucide-react';
import { Badge, Button, Checkbox, EmptyState, NumberField, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { previewSellBack, trading, useLots, usePlatform, type Property } from '@/data';
import { cn } from '@/lib/cn';
import { LotStateBadge, RiskNote, Row, TradingGate } from '@/portal/features/shared';
import { useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

export function SellBackTicket({ property, preselectLotId }: { property: Property; preselectLotId?: string }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { userId, kycApproved } = usePortalUser();
  const run = useRunAction();
  const navigate = useNavigate();
  const lots = useLots(userId).filter((v) => v.property.id === property.id && v.lot.status === 'active');
  const [lotId, setLotId] = useState<string | undefined>(preselectLotId);
  const [shares, setShares] = useState<number | null>(null);
  const [hardship, setHardship] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preselectLotId && lots.some((l) => l.lot.id === preselectLotId)) setLotId(preselectLotId);
    else if (!lotId || !lots.some((l) => l.lot.id === lotId)) setLotId(lots[0]?.lot.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectLotId, property.id, lots.length]);

  const selected = lots.find((l) => l.lot.id === lotId);
  useEffect(() => {
    setShares(selected?.lot.shares ?? null);
    setHardship(false);
  }, [selected?.lot.id, selected?.lot.shares]);

  const preview = useMemo(() => (selected ? previewSellBack(s, selected.lot.id, shares ?? selected.lot.shares, hardship) : undefined), [s, selected, shares, hardship]);

  const locked = preview?.state === 'locked';
  const disabled = !kycApproved || property.tradingFrozen || !selected || !preview || !preview.allowed || (shares ?? 0) <= 0 || (hardship && !reason.trim());

  const submit = () => {
    if (!userId || !selected) return;
    setBusy(true);
    const res = run(trading.requestSellBack(userId, selected.lot.id, { shares: shares ?? undefined, hardship, reason: hardship ? reason : undefined }), {
      title: t('portalB.trade.sellSubmitted'),
      description: t('portalB.trade.sellSubmittedHint'),
    });
    setBusy(false);
    if (res) navigate(`/orders/${res.order.id}`);
  };

  if (lots.length === 0) {
    return (
      <EmptyState
        size="sm"
        icon={<HandCoins />}
        title={t('portalB.trade.noLots')}
        description={t('portalB.trade.noLotsHint')}
        action={
          <Link to="/holdings">
            <Button size="sm" variant="secondary">{t('nav.holdings')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!kycApproved && <TradingGate reason="kyc" />}
      {property.tradingFrozen && <TradingGate reason="frozen" />}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-text">{t('portalB.trade.chooseLot')}</legend>
        <ul className="flex flex-col gap-2" role="radiogroup">
          {lots.map((v) => {
            const active = v.lot.id === lotId;
            return (
              <li key={v.lot.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLotId(v.lot.id)}
                  className={cn('flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:shadow-focus', active ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-line-strong')}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text tabular">{t('portalB.trade.lotLine', { n: fmt.num(v.lot.shares), price: fmt.money(v.lot.unitPrice) })}</p>
                    <p className="text-xs text-text-3">{t('portalB.trade.boughtOn', { date: fmt.date(v.lot.purchasedAt) })} · {t('trading.holdDays', { days: v.info.daysHeld })}</p>
                  </div>
                  <LotStateBadge state={v.state} penaltyPct={v.penaltyPct} size="sm" />
                </button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {selected && preview && (
        <>
          <NumberField label={t('portalB.trade.sharesToSell')} value={shares} onChange={setShares} min={1} max={selected.lot.shares} stepper hint={t('portalB.trade.ofLot', { n: fmt.num(selected.lot.shares) })} />

          <div className={cn('rounded-lg border p-3 text-sm', preview.windowOpen ? 'border-success/40 bg-success-soft/50' : 'border-line bg-surface-2/50')}>
            <div className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <div>
                <p className="font-medium text-text">{preview.windowOpen ? t('portalB.trade.windowOpen', { label: preview.windowOpen.label }) : t('portalB.trade.windowClosed')}</p>
                <p className="text-xs text-text-2">{preview.windowOpen ? t('portalB.trade.windowOpenHint') : t('portalB.trade.nextWindow', { label: preview.nextWindow.label })}</p>
              </div>
            </div>
          </div>

          <dl className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface-2/50 p-3">
            <Row label={t('trading.buyBackPrice')} value={fmt.money(preview.buyBackPrice)} />
            <Row label={t('portalB.trade.gross')} value={fmt.money(preview.gross)} />
            <Row label={t('portalB.trade.costBasis')} value={fmt.money(preview.cost)} />
            <Row label={t('portalB.trade.appreciationRealised')} value={<span className={preview.appreciation >= 0 ? 'text-up' : 'text-down'}>{fmt.money(preview.appreciation, { signed: true })}</span>} />
            <Row
              label={
                <span className="inline-flex items-center gap-1.5">
                  {t('trading.penalty')}
                  <LotStateBadge state={preview.state} penaltyPct={preview.penaltyPct} size="sm" />
                </span>
              }
              value={preview.penaltyAmount ? `− ${fmt.money(preview.penaltyAmount)}` : fmt.money(0)}
            />
            {selected.info.band && preview.penaltyPct > 0 && <Row label={t('portalB.trade.penaltyBand')} value={selected.info.band} />}
            <Row label={t('portalB.trade.netProceeds')} value={fmt.money(preview.net)} strong className="border-t border-line pt-1.5" />
          </dl>

          {locked && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft/50 p-3">
              <p className="text-sm font-medium text-text">{t('portalB.trade.lockedTitle', { days: preview.daysHeld })}</p>
              <p className="mt-0.5 text-xs text-text-2">{preview.reason}</p>
              <div className="mt-3 flex flex-col gap-2">
                <Checkbox label={t('portalB.trade.requestHardship')} hint={t('portalB.trade.hardshipHint')} checked={hardship} onChange={(e) => setHardship(e.target.checked)} />
                {hardship && <Textarea label={t('portalB.trade.hardshipReason')} required value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} showCount />}
              </div>
            </div>
          )}
          {!locked && preview.penaltyPct > 0 && <Badge tone="warn">{preview.reason}</Badge>}

          <RiskNote />
          <Button disabled={disabled} loading={busy} onClick={submit} fullWidth>
            {hardship ? t('portalB.trade.submitHardship') : t('portalB.trade.submitSell')}
          </Button>
          <p className="text-xs text-text-3">{preview.settlement}</p>
        </>
      )}
    </div>
  );
}
