import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { AreaChart } from '@/components/ui/AreaChart';
import { Card, CardHeader } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { DAY_MS, portfolioValueOn, usePlatform, type ChangePeriod, type Portfolio } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function useValueSeries(userId: string | undefined, period: ChangePeriod, currentValue: number, firstPurchase?: string) {
  const s = usePlatform();
  return useMemo(() => {
    if (!userId) return [] as { date: string; value: number }[];
    const now = Date.now();
    let days = period === 'day' ? 1 : period === 'week' ? 7 : period === 'month' ? 30 : Math.max(30, Math.ceil((now - new Date(firstPurchase ?? now).getTime()) / DAY_MS) + 1);
    days = Math.min(days, 400);
    const step = days > 120 ? Math.ceil(days / 120) : 1;
    const pts: { date: string; value: number }[] = [];
    for (let d = days; d > 0; d -= step) {
      const iso = new Date(now - d * DAY_MS).toISOString();
      pts.push({ date: iso, value: portfolioValueOn(s, userId, iso) });
    }
    pts.push({ date: new Date(now).toISOString(), value: currentValue });
    return pts;
  }, [s, userId, period, currentValue, firstPurchase]);
}

export function ValuePanel({ portfolio }: { portfolio: Portfolio }) {
  const { t } = useT();
  const f = useFmt();
  const [period, setPeriod] = useState<ChangePeriod>('month');
  const first = portfolio.lots[0]?.lot.purchasedAt;
  const series = useValueSeries(portfolio.userId, period, portfolio.value, first);
  const ch = portfolio.change[period];
  const up = ch.abs >= 0;
  return (
    <Card padding="md" className="flex flex-col gap-4">
      <CardHeader
        title={t('portalA.dash.valuePanel')}
        subtitle={
          <span className={cn('inline-flex items-center gap-1 tabular', up ? 'text-up' : 'text-down')}>
            {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
            {f.money(ch.abs, { signed: true })} ({f.pct(ch.pct, 2, true)})
          </span>
        }
        actions={
          <Tabs<ChangePeriod>
            variant="segmented"
            size="sm"
            value={period}
            onChange={setPeriod}
            items={[
              { value: 'day', label: t('trading.day') },
              { value: 'week', label: t('trading.week') },
              { value: 'month', label: t('trading.month') },
              { value: 'all', label: t('trading.all') },
            ]}
            aria-label={t('portalA.dash.valuePanel')}
          />
        }
      />
      {series.length > 1 ? (
        <AreaChart
          data={series}
          xKey="date"
          series={[{ key: 'value', label: t('trading.portfolioValue'), color: up ? 'var(--up)' : 'var(--down)' }]}
          height={220}
          xFormatter={(v) => f.date(String(v), period === 'day' ? 'short' : 'short')}
          yFormatter={(v) => f.money(v, { short: true })}
          tooltipFormatter={(v) => f.money(v)}
          yDomain={['dataMin', 'dataMax']}
          curve="monotone"
          aria-label={t('portalA.dash.valuePanel')}
        />
      ) : (
        <p className="py-10 text-center text-sm text-text-3">{t('portalA.dash.noHoldings')}</p>
      )}
      <p className="text-2xs text-text-3">{t('portalA.dash.valueNote')}</p>
    </Card>
  );
}
