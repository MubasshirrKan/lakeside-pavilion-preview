import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Snowflake } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { AreaChart, Badge, Card, EmptyState, ErrorState, StatGrid, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { selectPriceChange, selectPriceSeries, useProperties, usePlatform, useReady } from '@/data';
import { CounterpartyNote, PageLoading } from '@/portal/features/shared';
import { PropertyBoard } from '@/portal/features/trade/PropertyBoard';
import { BuyTicket } from '@/portal/features/trade/BuyTicket';
import { SellBackTicket } from '@/portal/features/trade/SellBackTicket';
import { TradeTape } from '@/portal/features/trade/TradeTape';
import { Depth } from '@/portal/features/trade/Depth';
import { propertyName, spreadPct, useFmt } from '@/portal/lib/dataAdapterB';

export default function TradePage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const properties = useProperties();
  const [params, setParams] = useSearchParams();
  const [side, setSide] = useState<'buy' | 'sell'>(params.get('side') === 'sell' || params.get('lot') ? 'sell' : 'buy');
  const lotParam = params.get('lot') ?? undefined;
  const selectedId = params.get('property') ?? (lotParam ? s.lots[lotParam]?.propertyId : undefined) ?? properties[0]?.id;
  const property = selectedId ? s.properties[selectedId] : undefined;

  useEffect(() => {
    if (lotParam) setSide('sell');
  }, [lotParam]);

  const series = useMemo(() => (property ? selectPriceSeries(s, property.id, 90) : []), [s, property]);
  const change = property ? selectPriceChange(s, property.id, 'month') : undefined;

  if (!ready) return <PageLoading />;
  if (properties.length === 0) return <ErrorState title={t('portalB.trade.noProperties')} />;

  const select = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('property', id);
    next.delete('lot');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader title={t('nav.trade')} subtitle={t('portalB.trade.subtitle')} compact />
      <CounterpartyNote className="mb-4" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(340px,1fr)]">
        <div className="flex flex-col gap-4">
          <PropertyBoard properties={properties} selectedId={property?.id} onSelect={select} />
          {property && (
            <Card padding="md">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-text">{propertyName(property, lang)}</h2>
                  <p className="text-xs text-text-3">{property.headline}</p>
                </div>
                {property.tradingFrozen && <Badge tone="danger" icon={<Snowflake />}>{t('status.frozen')}</Badge>}
              </div>
              <StatGrid
                size="sm"
                columns={4}
                items={[
                  { label: t('portalB.trade.ask'), value: fmt.money(property.sharePrice), hint: t('portalB.trade.askHint') },
                  { label: t('portalB.trade.bid'), value: fmt.money(property.buyBackPrice), hint: t('portalB.trade.bidHint') },
                  { label: t('trading.spread'), value: fmt.pct(spreadPct(property), 1) },
                  { label: t('portalB.trade.change30d'), value: fmt.pct(change?.pct ?? 0, 2, true), tone: (change?.pct ?? 0) >= 0 ? 'up' : 'down' },
                ]}
              />
              <div className="mt-4">
                {series.length > 1 ? (
                  <AreaChart
                    data={series.map((p) => ({ x: p.date, sell: p.sell, buyBack: p.buyBack }))}
                    series={[
                      { key: 'sell', label: t('trading.sellPrice') },
                      { key: 'buyBack', label: t('trading.buyBackPrice'), dashed: true },
                    ]}
                    height={200}
                    xKey="x"
                    xFormatter={(v) => fmt.date(String(v), 'short')}
                    yFormatter={(v) => fmt.money(v, { short: true })}
                    showLegend
                    aria-label={t('trading.priceHistory')}
                  />
                ) : (
                  <EmptyState size="sm" title={t('trading.priceHistory')} />
                )}
              </div>
            </Card>
          )}
          {property && <Depth property={property} />}
        </div>

        <div className="flex flex-col gap-4">
          {property && (
            <Card padding="md" className="lg:sticky lg:top-[calc(var(--topbar-h)+1rem)]">
              <Tabs
                variant="segmented"
                fullWidth
                aria-label={t('portalB.trade.ticket')}
                value={side}
                onChange={setSide}
                items={[
                  { value: 'buy', label: t('portalB.trade.buyTab') },
                  { value: 'sell', label: t('portalB.trade.sellTab') },
                ]}
                className="mb-4"
              />
              {side === 'buy' ? <BuyTicket key={property.id} property={property} /> : <SellBackTicket key={property.id} property={property} preselectLotId={lotParam} />}
            </Card>
          )}
          <TradeTape propertyId={property?.id} />
        </div>
      </div>
    </>
  );
}
