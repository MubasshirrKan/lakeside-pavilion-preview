// Pricing / inventory modals: set prices (with the 15 % guard rail), set
// valuation, issue or retire shares.

import { useEffect, useState } from 'react';
import { Button, Checkbox, Input, Modal, NumberField, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { pricing, type Property } from '@/data';
import { DetailList, InfoBanner, Row, todayLocal, useFmt, useRunAction, useStaff } from '@/admin/features/shared';

export function PriceModal({ property, open, onClose }: { property: Property; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const { staffId } = useStaff();
  const run = useRunAction();
  const [sell, setSell] = useState<number | null>(property.sharePrice);
  const [buyBack, setBuyBack] = useState<number | null>(property.buyBackPrice);
  const [note, setNote] = useState('');
  const [override, setOverride] = useState(false);
  const [guard, setGuard] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setSell(property.sharePrice);
      setBuyBack(property.buyBackPrice);
      setNote('');
      setOverride(false);
      setGuard(null);
    }
  }, [open, property.id, property.sharePrice, property.buyBackPrice]);

  const movePct = sell && property.sharePrice ? ((sell - property.sharePrice) / property.sharePrice) * 100 : 0;
  const spread = sell && buyBack ? ((sell - buyBack) / sell) * 100 : 0;
  const big = Math.abs(movePct) > 15;
  const buyBackInvalid = sell !== null && buyBack !== null && (buyBack > sell || buyBack < sell * 0.8);

  const submit = () => {
    if (!staffId || !sell) return;
    setBusy(true);
    const res = pricing.setPrice(staffId, property.id, { sell, buyBack: buyBack ?? undefined, note: note || undefined, override });
    setBusy(false);
    if (!res.ok && res.code === 'GUARD_RAIL') {
      setGuard(res.error);
      return;
    }
    const data = run(res, { title: t('adminA.pricing.priceSetToast', { name: property.name }), description: t('adminA.pricing.priceSetHint', { sell: fmt.money(sell), buyBack: fmt.money(buyBack ?? 0) }) });
    if (data) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('adminA.pricing.setPrices')}
      description={property.name}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={submit} loading={busy} disabled={!sell || buyBackInvalid || (big && (!override || !note.trim()))}>{t('adminA.pricing.publishPrice')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <DetailList>
          <Row label={t('adminA.pricing.currentSell')} value={fmt.money(property.sharePrice)} />
          <Row label={t('adminA.pricing.currentBuyBack')} value={fmt.money(property.buyBackPrice)} />
        </DetailList>
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField label={t('adminA.pricing.newSell')} value={sell} onChange={setSell} currency="BDT" min={1} hint={sell ? t('adminA.pricing.move', { pct: fmt.pct(movePct, 1, true) }) : undefined} error={big && !override ? t('adminA.pricing.guardRail') : undefined} />
          <NumberField label={t('adminA.pricing.newBuyBack')} value={buyBack} onChange={setBuyBack} currency="BDT" min={1} hint={t('adminA.pricing.spreadHint', { pct: fmt.pct(spread, 1) })} error={buyBackInvalid ? t('adminA.pricing.buyBackRange') : undefined} />
        </div>
        {guard && <InfoBanner tone="warn" title={t('adminA.pricing.guardRailTitle')}>{guard}</InfoBanner>}
        {big && (
          <Checkbox label={t('adminA.pricing.overrideLabel')} hint={t('adminA.pricing.overrideHint')} checked={override} onChange={(e) => setOverride(e.target.checked)} />
        )}
        <Textarea label={t('adminA.shared.note')} value={note} onChange={(e) => setNote(e.target.value)} rows={2} optionalText={big ? undefined : t('common.optional')} error={big && override && !note.trim() ? t('adminA.shared.noteRequired') : undefined} placeholder={t('adminA.pricing.notePlaceholder')} />
      </div>
    </Modal>
  );
}

export function ValuationModal({ property, open, onClose }: { property: Property; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const { staffId } = useStaff();
  const run = useRunAction();
  const [valuation, setValuation] = useState<number | null>(property.valuation);
  const [date, setDate] = useState(todayLocal());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setValuation(property.valuation);
      setDate(todayLocal());
      setNote('');
    }
  }, [open, property.id, property.valuation]);
  const perShare = valuation && property.totalShares ? valuation / property.totalShares : 0;
  const submit = () => {
    if (!staffId || !valuation) return;
    setBusy(true);
    const data = run(pricing.setValuation(staffId, property.id, valuation, new Date(date).toISOString(), note || undefined), { title: t('adminA.pricing.valuationToast', { name: property.name }) });
    setBusy(false);
    if (data) onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={t('adminA.pricing.setValuation')} description={property.name} size="md" footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" onClick={submit} loading={busy} disabled={!valuation}>{t('common.save')}</Button></>}>
      <div className="flex flex-col gap-4">
        <DetailList>
          <Row label={t('adminA.pricing.currentValuation')} value={`${fmt.money(property.valuation, { short: true })} · ${fmt.date(property.valuationDate)}`} />
        </DetailList>
        <NumberField label={t('adminA.pricing.newValuation')} value={valuation} onChange={setValuation} currency="BDT" min={1} hint={valuation ? t('adminA.pricing.perShareImplied', { amount: fmt.money(Math.round(perShare)) }) : undefined} />
        <Input type="date" label={t('adminA.pricing.valuationDate')} value={date} onChange={(e) => setDate(e.target.value)} />
        <Textarea label={t('adminA.shared.note')} value={note} onChange={(e) => setNote(e.target.value)} rows={2} optionalText={t('common.optional')} placeholder={t('adminA.pricing.valuationNotePlaceholder')} />
      </div>
    </Modal>
  );
}

export function SharesModal({ property, mode, open, onClose }: { property: Property; mode: 'issue' | 'retire'; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const { staffId } = useStaff();
  const run = useRunAction();
  const [count, setCount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setCount(null);
      setNote('');
    }
  }, [open, mode, property.id]);
  const invalid = !count || count <= 0 || (mode === 'retire' && count > property.sharesAvailable);
  const submit = () => {
    if (!staffId || !count) return;
    setBusy(true);
    const res = mode === 'issue' ? pricing.issueShares(staffId, property.id, count, note || undefined) : pricing.retireShares(staffId, property.id, count, note || undefined);
    setBusy(false);
    const data = run(res, { title: mode === 'issue' ? t('adminA.inventory.issuedToast', { count: fmt.num(count), name: property.name }) : t('adminA.inventory.retiredToast', { count: fmt.num(count), name: property.name }) });
    if (data) onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={mode === 'issue' ? t('adminA.inventory.issueShares') : t('adminA.inventory.retireShares')} description={property.name} size="sm" footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button variant={mode === 'retire' ? 'danger' : 'primary'} onClick={submit} loading={busy} disabled={invalid}>{mode === 'issue' ? t('adminA.inventory.issue') : t('adminA.inventory.retire')}</Button></>}>
      <div className="flex flex-col gap-4">
        <DetailList>
          <Row label={t('adminA.inventory.issued')} value={fmt.num(property.totalShares)} />
          <Row label={t('adminA.inventory.available')} value={fmt.num(property.sharesAvailable)} />
        </DetailList>
        <NumberField label={t('adminA.shared.shares')} value={count} onChange={setCount} min={1} max={mode === 'retire' ? property.sharesAvailable : undefined} stepper hint={mode === 'retire' ? t('adminA.inventory.retireHint', { count: fmt.num(property.sharesAvailable) }) : t('adminA.inventory.issueHint')} error={count && mode === 'retire' && count > property.sharesAvailable ? t('adminA.inventory.retireTooMany') : undefined} />
        <Textarea label={t('adminA.shared.note')} value={note} onChange={(e) => setNote(e.target.value)} rows={2} optionalText={t('common.optional')} />
      </div>
    </Modal>
  );
}
