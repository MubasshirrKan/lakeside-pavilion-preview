import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Sparkline } from '@/components/ui/Sparkline';
import { Table, type Column } from '@/components/ui/Table';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { usePlatform, type Portfolio, type PortfolioByProperty } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function HoldingsTable({ portfolio }: { portfolio: Portfolio }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const navigate = useNavigate();
  const sparks = useMemo(() => {
    const out: Record<string, number[]> = {};
    for (const b of portfolio.byProperty) out[b.propertyId] = (s.priceHistory[b.propertyId] ?? []).slice(-30).map((p) => p.buyBack);
    return out;
  }, [s.priceHistory, portfolio.byProperty]);

  const columns: Column<PortfolioByProperty>[] = [
    {
      key: 'property',
      header: t('portalA.dash.property'),
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-text">{lang === 'bn' && r.property.nameBn ? r.property.nameBn : r.property.name}</p>
          <p className="text-xs text-text-3 tabular">{t('portalA.dash.sharesN', { n: f.number(r.shares) })} · {f.pct(r.weightPct, 0)}</p>
        </div>
      ),
      sortValue: (r) => r.property.name,
    },
    { key: 'spark', header: t('portalA.dash.trend30'), cell: (r) => <Sparkline data={sparks[r.propertyId] ?? []} height={28} width={96} aria-label={t('portalA.dash.trend30')} />, hideBelow: 'sm', align: 'center' },
    { key: 'invested', header: t('trading.invested'), cell: (r) => f.money(r.invested), numeric: true, sortValue: (r) => r.invested, hideBelow: 'md' },
    { key: 'value', header: t('portalA.dash.value'), cell: (r) => <span className="font-medium">{f.money(r.value)}</span>, numeric: true, sortValue: (r) => r.value },
    {
      key: 'appreciation',
      header: t('trading.appreciation'),
      cell: (r) => (
        <span className={cn('tabular', r.appreciation >= 0 ? 'text-up' : 'text-down')}>
          {f.money(r.appreciation, { signed: true })}
          <span className="ml-1 text-xs opacity-80">({f.pct(r.appreciationPct, 1, true)})</span>
        </span>
      ),
      numeric: true,
      sortValue: (r) => r.appreciationPct,
    },
  ];

  return (
    <Card padding="none">
      <div className="p-4 pb-0 sm:p-5 sm:pb-0">
        <CardHeader
          title={t('portalA.dash.holdingsByProperty')}
          actions={
            <Link to="/holdings" className="hover:no-underline">
              <Button variant="link" size="sm">
                {t('common.seeAll')}
              </Button>
            </Link>
          }
        />
      </div>
      <Table<PortfolioByProperty>
        columns={columns}
        rows={portfolio.byProperty}
        rowKey={(r) => r.propertyId}
        onRowClick={(r) => navigate(`/market/${r.property.slug}`)}
        defaultSort={{ key: 'value', direction: 'desc' }}
        emptyTitle={t('portalA.dash.noHoldings')}
        emptyDescription={t('portalA.dash.noHoldingsHint')}
        emptyAction={
          <Link to="/market" className="hover:no-underline">
            <Button size="sm">{t('nav.market')}</Button>
          </Link>
        }
        dense
      />
    </Card>
  );
}
