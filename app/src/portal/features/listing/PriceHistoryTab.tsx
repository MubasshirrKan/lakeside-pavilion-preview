import { useMemo, useState } from 'react';
import { AreaChart } from '@/components/ui/AreaChart';
import { CandleChart, type Candle } from '@/components/ui/CandleChart';
import { StatGrid } from '@/components/ui/StatGrid';
import { Tabs } from '@/components/ui/Tabs';
import { useT } from '@/i18n/useT';
import { selectPriceChange, usePlatform, usePriceSeries, type ChangePeriod, type Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

type Range = '1W' | '1M' | '3M' | 'ALL';
type Mode = 'area' | 'candles';

export function PriceHistoryTab({ property: p }: { property: Property }) {
  const { t } = useT();
  const f = useFmt();
  const s = usePlatform();
  const [range, setRange] = useState<Range>('3M');
  const [mode, setMode] = useState<Mode>('area');
  const days = range === '1W' ? 7 : range === '1M' ? 30 : range === '3M' ? 90 : undefined;
  const series = usePriceSeries(p.id, days);
  const data = useMemo(() => series.map((x) => ({ date: x.date, sell: x.sell, buyBack: x.buyBack })), [series]);
  const candles = useMemo<Candle[]>(() => {
    const bucket = range === '1W' ? 1 : range === '1M' ? 2 : 7;
    const out: Candle[] = [];
    for (let i = 0; i < series.length; i += bucket) {
      const slice = series.slice(i, i + bucket);
      if (!slice.length) continue;
      out.push({ date: slice[slice.length - 1].date, open: slice[0].sell, close: slice[slice.length - 1].sell, high: Math.max(...slice.map((x) => x.sell)), low: Math.min(...slice.map((x) => x.sell)) });
    }
    return out;
  }, [series, range]);
  const period: ChangePeriod = range === '1W' ? 'week' : range === '1M' ? 'month' : 'all';
  const change = selectPriceChange(s, p.id, period);
  const high = series.length ? Math.max(...series.map((x) => x.sell)) : p.sharePrice;
  const low = series.length ? Math.min(...series.map((x) => x.sell)) : p.sharePrice;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs<Range> variant="pills" size="sm" value={range} onChange={setRange} items={[{ value: '1W', label: t('trading.week') }, { value: '1M', label: t('trading.month') }, { value: '3M', label: t('portalA.listing.threeMonths') }, { value: 'ALL', label: t('trading.all') }]} aria-label={t('portalA.listing.range')} />
        <Tabs<Mode> variant="segmented" size="sm" value={mode} onChange={setMode} items={[{ value: 'area', label: t('portalA.listing.areaMode') }, { value: 'candles', label: t('portalA.listing.candleMode') }]} aria-label={t('portalA.listing.chartMode')} />
      </div>
      <StatGrid
        variant="inline"
        size="sm"
        columns={4}
        items={[
          { label: t('trading.sellPrice'), value: f.money(p.sharePrice), tone: 'brand' },
          { label: t('trading.buyBackPrice'), value: f.money(p.buyBackPrice) },
          { label: t('trading.change'), value: `${f.money(change.abs, { signed: true })} (${f.pct(change.pct, 2, true)})`, tone: change.abs >= 0 ? 'up' : 'down' },
          { label: `${t('trading.high')} / ${t('trading.low')}`, value: `${f.money(high)} / ${f.money(low)}` },
        ]}
      />
      {series.length < 2 ? (
        <p className="py-10 text-center text-sm text-text-3">{t('common.noResults')}</p>
      ) : mode === 'area' ? (
        <AreaChart
          data={data}
          xKey="date"
          series={[
            { key: 'sell', label: t('trading.sellPrice'), color: 'var(--chart-1)' },
            { key: 'buyBack', label: t('trading.buyBackPrice'), color: 'var(--chart-2)', dashed: true },
          ]}
          height={280}
          showLegend
          xFormatter={(v) => f.date(String(v), 'short')}
          yFormatter={(v) => f.money(v, { short: true })}
          tooltipFormatter={(v) => f.money(v)}
          yDomain={['dataMin', 'dataMax']}
          aria-label={t('trading.priceHistory')}
        />
      ) : (
        <CandleChart data={candles} height={280} xFormatter={(v) => f.date(v, 'short')} yFormatter={(v) => f.money(v, { short: true })} aria-label={t('trading.priceHistory')} />
      )}
      <p className="text-2xs text-text-3">{t('portalA.listing.priceNote')}</p>
    </div>
  );
}
