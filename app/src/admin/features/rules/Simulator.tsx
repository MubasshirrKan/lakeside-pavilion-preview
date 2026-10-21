// Penalty simulator: pick an investor's lot and a sale date, preview the penalty
// under the current rules and under the draft side by side.

import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { Badge, Card, Input, SearchInput, Select } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { penaltyForSale, usePlatform, type Lot, type SalePreview, type ShareRules } from '@/data';
import { DetailList, Row, propertyLabel, todayLocal, useFmt } from '@/admin/features/shared';

export function Simulator({ current, draft }: { current: ShareRules; draft: ShareRules }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const [q, setQ] = useState('');
  const [userId, setUserId] = useState<string>('');
  const [lotId, setLotId] = useState<string>('');
  const [saleDate, setSaleDate] = useState(todayLocal());

  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    return Object.values(s.users).filter((u) => u.name.toLowerCase().includes(needle) || u.phone.includes(needle)).slice(0, 8);
  }, [q, s.users]);
  const lots: Lot[] = useMemo(() => (userId ? Object.values(s.lots).filter((l) => l.userId === userId && l.status !== 'sold').sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt)) : []), [userId, s.lots]);
  const lot = lotId ? s.lots[lotId] : lots[0];
  const property = lot ? s.properties[lot.propertyId] : undefined;
  const on = new Date(`${saleDate}T12:00:00`).toISOString();

  const previews = useMemo(() => {
    if (!lot || !property) return null;
    const cur = penaltyForSale(lot, property.buyBackPrice, on, current);
    // under the draft, maturity follows the draft maturity months from the purchase date
    const draftLot = { ...lot, maturesAt: '' };
    const dr = penaltyForSale(draftLot, property.buyBackPrice, on, draft);
    return { cur, dr };
  }, [lot, property, on, current, draft]);

  const Column = ({ title, p, highlight }: { title: string; p: SalePreview; highlight?: boolean }) => (
    <div className={cn('rounded-md border p-3', highlight ? 'border-brand bg-brand-soft/40' : 'border-line bg-surface')}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-text">{title}</p>
        <Badge tone={p.state === 'locked' ? 'danger' : p.state === 'penalty' ? 'warn' : 'success'} size="sm">{p.state === 'locked' ? t('status.locked') : p.state === 'penalty' ? t('adminA.rules.simPenalty') : t('status.matured')}</Badge>
      </div>
      <DetailList>
        <Row label={t('adminA.rules.simDaysHeld')} value={fmt.num(p.daysHeld)} />
        <Row label={t('adminA.trades.gross')} value={fmt.money(p.gross)} />
        <Row label={t('adminA.trades.penalty')} value={`${fmt.money(p.penaltyAmount)} (${fmt.pct(p.penaltyPct, 1)})`} />
        <Row label={t('adminA.trades.net')} value={fmt.money(p.net)} strong />
        <Row label={t('adminA.rules.simAllowed')} value={p.allowed ? t('common.yes') : p.requiresHardship ? t('adminA.rules.simHardship') : t('common.no')} />
      </DetailList>
      <p className="mt-2 text-xs text-text-3">{p.reason}</p>
    </div>
  );

  return (
    <Card padding="md">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-text">
        <Calculator className="size-4 text-text-3" aria-hidden />
        {t('adminA.rules.simulator')}
      </h3>
      <p className="mb-3 text-xs text-text-3">{t('adminA.rules.simulatorHint')}</p>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col gap-1">
          <SearchInput value={q} onChange={setQ} placeholder={t('adminA.trades.findInvestor')} size="sm" debounce={120} aria-label={t('adminA.shared.investor')} />
          {matches.length > 0 && !userId && (
            <ul className="max-h-40 overflow-y-auto rounded-md border border-line bg-surface text-sm">
              {matches.map((u) => (
                <li key={u.id}>
                  <button type="button" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-surface-2" onClick={() => { setUserId(u.id); setLotId(''); setQ(u.name); }}>
                    <span>{lang === 'bn' && u.nameBn ? u.nameBn : u.name}</span>
                    <span className="font-mono text-xs text-text-3">{u.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {userId && (
            <button type="button" className="self-start text-xs text-link" onClick={() => { setUserId(''); setLotId(''); setQ(''); }}>
              {t('common.clear')}
            </button>
          )}
        </div>
        <Select size="sm" label={t('adminA.trades.lot')} value={lot?.id ?? ''} onChange={setLotId} options={lots.map((l) => ({ value: l.id, label: `${propertyLabel(s.properties[l.propertyId], lang)} · ${fmt.num(l.shares)} · ${fmt.date(l.purchasedAt)}` }))} placeholder={userId ? (lots.length ? t('common.select') : t('adminA.rules.simNoLots')) : t('adminA.rules.simPickInvestor')} disabled={!lots.length} />
        <Input type="date" size="sm" label={t('adminA.rules.simSaleDate')} value={saleDate} onChange={(e) => setSaleDate(e.target.value || todayLocal())} />
      </div>
      {previews && lot && property ? (
        <div className="mt-4">
          <p className="mb-2 text-xs text-text-2">
            {propertyLabel(property, lang)} · {t('adminA.rules.simLotLine', { shares: fmt.num(lot.shares), price: fmt.money(lot.unitPrice), date: fmt.date(lot.purchasedAt) })} · {t('adminA.pricing.buyBackPrice')} {fmt.money(property.buyBackPrice)}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <Column title={t('adminA.rules.simCurrent', { version: fmt.num(current.version) })} p={previews.cur} />
            <Column title={t('adminA.rules.simDraft')} p={previews.dr} highlight />
          </div>
          {previews.cur.net !== previews.dr.net && (
            <p className={cn('mt-2 text-sm font-medium', previews.dr.net > previews.cur.net ? 'text-success' : 'text-danger')}>
              {t('adminA.rules.simDelta', { amount: fmt.money(previews.dr.net - previews.cur.net, { signed: true }) })}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-text-3">{t('adminA.rules.simEmpty')}</p>
      )}
    </Card>
  );
}
