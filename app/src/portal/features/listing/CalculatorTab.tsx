import { useMemo, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { NumberField } from '@/components/ui/NumberField';
import { StatGrid } from '@/components/ui/StatGrid';
import { Tabs } from '@/components/ui/Tabs';
import { useT } from '@/i18n/useT';
import { usePrefs } from '@/i18n/prefs';
import { currentShareRules, format, maturityDate, projectedValue, useStore, type Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

type Mode = 'amount' | 'shares';

/** Scenario annual rates, clearly labelled as projections. */
const SCENARIOS: { key: 'cautious' | 'base' | 'optimistic'; pct: number }[] = [
  { key: 'cautious', pct: 5 },
  { key: 'base', pct: 9 },
  { key: 'optimistic', pct: 12 },
];

export function CalculatorTab({ property: p, onApplyShares }: { property: Property; onApplyShares?: (shares: number) => void }) {
  const { t, lang } = useT();
  const f = useFmt();
  const { currency } = usePrefs();
  const rules = useStore((st) => currentShareRules(st.state));
  const [mode, setMode] = useState<Mode>('amount');
  const [amount, setAmount] = useState<number | null>(p.sharePrice * Math.max(p.minShares, 10));
  const [shares, setShares] = useState<number | null>(Math.max(p.minShares, 10));

  const qty = useMemo(() => {
    if (mode === 'shares') return Math.max(0, Math.floor(shares ?? 0));
    const bdt = currency === 'USD' ? format.fromUsd(amount ?? 0) : (amount ?? 0);
    return Math.max(0, Math.floor(bdt / p.sharePrice));
  }, [mode, shares, amount, currency, p.sharePrice]);
  const invested = qty * p.sharePrice;
  const now = new Date().toISOString();
  const matures = maturityDate(now, rules);
  const years = rules.maturityMonths / 12;
  const spread = p.sharePrice ? p.buyBackPrice / p.sharePrice : 1;
  const belowMin = qty < p.minShares;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
        <Tabs<Mode> variant="segmented" size="sm" value={mode} onChange={setMode} items={[{ value: 'amount', label: t('portalA.listing.calc.byAmount') }, { value: 'shares', label: t('portalA.listing.calc.byShares') }]} aria-label={t('trading.calculator')} />
        {mode === 'amount' ? <NumberField label={t('portalA.listing.calc.amount')} value={amount} onChange={setAmount} currency={currency} min={0} /> : <NumberField label={t('trading.shares')} value={shares} onChange={setShares} min={p.minShares} max={p.maxSharesPerInvestor} stepper />}
      </div>
      <StatGrid
        variant="inline"
        size="sm"
        columns={4}
        items={[
          { label: t('trading.shares'), value: f.number(qty), hint: belowMin ? t('trading.minShares', { n: f.digits(p.minShares) }) : undefined, tone: belowMin ? 'down' : 'default' },
          { label: t('trading.invested'), value: f.money(invested) },
          { label: t('portalA.listing.calc.buyBackToday'), value: f.money(Math.round(qty * p.buyBackPrice)), hint: t('portalA.listing.calc.spreadNote', { pct: f.pct((1 - spread) * 100, 1) }) },
          { label: t('trading.maturity'), value: f.date(matures, 'long'), hint: t('portalA.market.maturityMonths', { n: f.digits(rules.maturityMonths) }) },
        ]}
      />
      <div>
        <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-text">
          <Calculator className="size-4 text-accent" /> {t('portalA.listing.calc.projectedTitle')}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {SCENARIOS.map((sc) => {
            const gross = projectedValue(invested, sc.pct, years);
            const atBuyBack = Math.round(gross * spread);
            return (
              <div key={sc.key} className={`rounded-xl border p-4 ${sc.key === 'base' ? 'border-brand bg-brand-soft/40' : 'border-line bg-surface'}`}>
                <p className="text-xs font-medium uppercase tracking-wider text-text-3">{t(`portalA.listing.calc.scenario.${sc.key}`)}</p>
                <p className="text-2xs text-text-3 tabular">{t('portalA.listing.calc.perYear', { pct: f.pct(sc.pct, 0) })}</p>
                <p className="mt-2 font-display text-xl font-semibold tabular text-text">{f.money(atBuyBack)}</p>
                <p className="text-xs tabular text-up">+{f.money(atBuyBack - invested)}</p>
                <p className="mt-1 text-2xs text-text-3">{t('portalA.listing.calc.atMaturity')}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-2 inline-flex items-start gap-1.5 text-xs text-text-3">
          <Info className="mt-0.5 size-3.5 shrink-0" /> {t('portalA.listing.calc.riskNote')}
        </p>
      </div>
      <div className="rounded-lg border border-line bg-surface-2/50 p-4">
        <p className="text-sm font-medium text-text">{t('portalA.listing.calc.earlyExitTitle')}</p>
        <ul className="mt-2 grid gap-2 text-sm text-text-2 sm:grid-cols-3">
          <li className="rounded-md bg-surface px-3 py-2">
            <span className="block text-2xs uppercase tracking-wider text-text-3">{t('portalA.listing.calc.tierDays', { from: f.digits(0), to: f.digits(rules.minHoldDays) })}</span>
            {t('portalA.listing.calc.locked')}
          </li>
          {rules.penaltyTiers.map((tier) => {
            const sell = Math.round(qty * p.buyBackPrice);
            const pen = Math.round((sell * tier.penaltyPct) / 100);
            return (
              <li key={tier.fromDay} className="rounded-md bg-surface px-3 py-2">
                <span className="block text-2xs uppercase tracking-wider text-text-3">{t('portalA.listing.calc.tierDays', { from: f.digits(tier.fromDay), to: f.digits(tier.toDay) })}</span>
                <span className="tabular">
                  {t('portalA.listing.calc.penalty', { pct: format.pct(tier.penaltyPct, lang, 1) })} ≈ {f.money(pen)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-2xs text-text-3">{t('portalA.listing.calc.windows', { windows: rules.buyBackWindows.map((w) => `${new Date(Date.UTC(2026, w.month - 1, 1)).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long' })} ${f.digits(w.days[0])}–${f.digits(w.days[1])}`).join(', ') })}</p>
      </div>
      {onApplyShares && !belowMin && (
        <button type="button" onClick={() => onApplyShares(qty)} className="self-start text-sm font-medium text-link hover:underline">
          {t('portalA.listing.calc.useInBuyPanel', { n: f.number(qty) })}
        </button>
      )}
    </div>
  );
}
