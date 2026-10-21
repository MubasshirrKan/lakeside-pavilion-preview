import { Snowflake } from 'lucide-react';
import { Badge, ProgressBar, Sparkline } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { selectPriceChange, selectPriceSeries, usePlatform, type Property } from '@/data';
import { cn } from '@/lib/cn';
import { propertyName, spreadPct, useFmt } from '@/portal/lib/dataAdapterB';

export interface PropertyBoardProps {
  properties: Property[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

function Change({ pct }: { pct: number }) {
  const fmt = useFmt();
  const tone = pct > 0 ? 'text-up' : pct < 0 ? 'text-down' : 'text-text-3';
  return <span className={cn('tabular text-xs font-medium', tone)}>{fmt.pct(pct, 2, true)}</span>;
}

/** Per-property management bid/ask board. Ask = management sell price (you buy), bid = buy-back price (you sell). */
export function PropertyBoard({ properties, selectedId, onSelect }: PropertyBoardProps) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="hidden grid-cols-[1.6fr_1fr_1fr_0.7fr_0.8fr_0.8fr_1.2fr] gap-2 border-b border-line bg-surface-2 px-4 py-2 text-2xs font-semibold uppercase tracking-wide text-text-3 lg:grid">
        <span>{t('portalB.trade.property')}</span>
        <span className="text-right">{t('portalB.trade.ask')}</span>
        <span className="text-right">{t('portalB.trade.bid')}</span>
        <span className="text-right">{t('trading.spread')}</span>
        <span className="text-right">{t('portalB.trade.change24h')}</span>
        <span className="text-right">{t('portalB.trade.change7d')}</span>
        <span>{t('trading.available')}</span>
      </div>
      <ul role="listbox" aria-label={t('portalB.trade.board')} className="divide-y divide-line">
        {properties.map((p) => {
          const d1 = selectPriceChange(s, p.id, 'day');
          const d7 = selectPriceChange(s, p.id, 'week');
          const series = selectPriceSeries(s, p.id, 30).map((x) => x.sell);
          const soldPct = p.totalShares ? ((p.totalShares - p.sharesAvailable) / p.totalShares) * 100 : 0;
          const selected = p.id === selectedId;
          return (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(p.id)}
                className={cn(
                  'grid w-full grid-cols-[1fr_auto] gap-x-3 gap-y-2 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2 lg:grid-cols-[1.6fr_1fr_1fr_0.7fr_0.8fr_0.8fr_1.2fr] lg:items-center lg:gap-2',
                  selected && 'bg-brand-soft/60 hover:bg-brand-soft/60',
                )}
              >
                <div className="min-w-0 lg:col-span-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-text">{propertyName(p, lang)}</span>
                    {p.tradingFrozen && (
                      <Badge tone="danger" size="sm" icon={<Snowflake />}>{t('status.frozen')}</Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 lg:hidden">
                    <Sparkline data={series.length > 1 ? series : [p.sharePrice, p.sharePrice]} height={22} width={72} aria-label={t('trading.priceHistory')} />
                    <Change pct={d1.pct} />
                    <span className="text-2xs text-text-3">24h</span>
                    <Change pct={d7.pct} />
                    <span className="text-2xs text-text-3">7d</span>
                  </div>
                </div>
                <div className="text-right lg:contents">
                  <div className="lg:text-right">
                    <span className="block text-2xs uppercase tracking-wide text-text-3 lg:hidden">{t('portalB.trade.ask')}</span>
                    <span className="tabular text-sm font-semibold text-text">{fmt.money(p.sharePrice)}</span>
                  </div>
                  <div className="lg:text-right">
                    <span className="block text-2xs uppercase tracking-wide text-text-3 lg:hidden">{t('portalB.trade.bid')}</span>
                    <span className="tabular text-sm text-text-2">{fmt.money(p.buyBackPrice)}</span>
                  </div>
                  <span className="hidden tabular text-xs text-text-2 lg:block lg:text-right">{fmt.pct(spreadPct(p), 1)}</span>
                  <span className="hidden lg:block lg:text-right"><Change pct={d1.pct} /></span>
                  <span className="hidden lg:block lg:text-right"><Change pct={d7.pct} /></span>
                </div>
                <div className="col-span-2 lg:col-span-1">
                  <ProgressBar value={soldPct} size="sm" tone={p.sharesAvailable === 0 ? 'accent' : 'brand'} />
                  <p className="mt-1 text-2xs text-text-3 tabular">
                    {t('portalB.trade.availableOf', { n: fmt.num(p.sharesAvailable), total: fmt.num(p.totalShares) })}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
