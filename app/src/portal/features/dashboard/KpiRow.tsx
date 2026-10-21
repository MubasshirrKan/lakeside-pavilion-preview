import { Layers, PiggyBank, TrendingUp, Wallet } from 'lucide-react';
import { KpiTile } from '@/components/ui/KpiTile';
import { Sparkline } from '@/components/ui/Sparkline';
import { useT } from '@/i18n/useT';
import type { Portfolio } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function KpiRow({ portfolio, valueSeries }: { portfolio: Portfolio; valueSeries: number[] }) {
  const { t } = useT();
  const f = useFmt();
  const p = portfolio;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiTile label={t('trading.portfolioValue')} value={f.money(p.value, { short: p.value >= 10_000_000 })} delta={p.change.day.pct} deltaLabel={t('portalA.dash.vsYesterday')} icon={<Wallet />} sparkline={<Sparkline data={valueSeries} height={28} />} tone="brand" />
      <KpiTile label={t('trading.invested')} value={f.money(p.invested, { short: p.invested >= 10_000_000 })} hint={t('portalA.dash.lotsCount', { n: f.digits(p.lots.length) })} icon={<PiggyBank />} />
      <KpiTile label={t('trading.appreciation')} value={f.money(p.unrealised, { signed: true, short: Math.abs(p.unrealised) >= 10_000_000 })} delta={p.unrealisedPct} deltaLabel={t('portalA.dash.sinceInvested')} icon={<TrendingUp />} />
      <KpiTile label={t('portalA.dash.holdings')} value={f.digits(p.byProperty.length)} hint={t('portalA.dash.sharesTotal', { n: f.number(p.byProperty.reduce((a, b) => a + b.shares, 0)) })} icon={<Layers />} />
    </div>
  );
}
