// 30-day assets-under-management area chart (value of active lots at the
// buy-back price on each day, using the price history).

import { useMemo } from 'react';
import { AreaChart, Card } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { DAY_MS, type PlatformState } from '@/data';
import { useFmt } from '@/admin/features/shared';

const DAYS = 30;

export function computeAumSeries(s: Pick<PlatformState, 'lots' | 'properties' | 'priceHistory'>, days = DAYS, now = Date.now()): { date: string; aum: number }[] {
  const dayEnds: number[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * DAY_MS);
    d.setHours(23, 59, 59, 999);
    dayEnds.push(d.getTime());
  }
  // per-property buy-back price on each day
  const priceByProp = new Map<string, number[]>();
  for (const p of Object.values(s.properties)) {
    const series = s.priceHistory[p.id] ?? [];
    const spread = p.sharePrice ? p.buyBackPrice / p.sharePrice : 0.97;
    const arr: number[] = [];
    let idx = 0;
    let price = series[0]?.sell ?? p.sharePrice;
    for (const t of dayEnds) {
      while (idx < series.length && new Date(series[idx].date).getTime() <= t) {
        price = series[idx].sell;
        idx++;
      }
      arr.push(Math.round(price * spread));
    }
    // today uses the live buy-back price
    arr[arr.length - 1] = p.buyBackPrice;
    priceByProp.set(p.id, arr);
  }
  const totals = new Array<number>(days).fill(0);
  for (const lot of Object.values(s.lots)) {
    if (lot.status === 'sold') continue;
    const prices = priceByProp.get(lot.propertyId);
    if (!prices) continue;
    const bought = new Date(lot.purchasedAt).getTime();
    for (let i = 0; i < days; i++) {
      if (bought <= dayEnds[i]) totals[i] += lot.shares * prices[i];
    }
  }
  return dayEnds.map((t, i) => ({ date: new Date(t).toISOString().slice(0, 10), aum: totals[i] }));
}

export function AumChart({ s, className }: { s: PlatformState; className?: string }) {
  const { t } = useT();
  const fmt = useFmt();
  const data = useMemo(() => computeAumSeries(s), [s.lots, s.properties, s.priceHistory]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = data[0]?.aum ?? 0;
  const last = data[data.length - 1]?.aum ?? 0;
  const change = first ? ((last - first) / first) * 100 : 0;
  return (
    <Card padding="md" className={className}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-text">{t('adminA.overview.aumChart')}</h3>
          <p className="text-xs text-text-3">{t('adminA.overview.aumChartHint')}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-lg font-semibold tabular text-text">{fmt.money(last, { short: true })}</p>
          <p className={change >= 0 ? 'text-xs text-success' : 'text-xs text-danger'}>{fmt.pct(change, 1, true)} · {t('adminA.overview.last30d')}</p>
        </div>
      </div>
      <AreaChart data={data} xKey="date" series={[{ key: 'aum', label: t('adminA.overview.aum') }]} height={220} xFormatter={(v) => fmt.date(String(v), 'short')} yFormatter={(v) => fmt.money(v, { short: true })} tooltipFormatter={(v) => fmt.money(v)} yDomain={['dataMin', 'auto']} aria-label={t('adminA.overview.aumChart')} />
    </Card>
  );
}
