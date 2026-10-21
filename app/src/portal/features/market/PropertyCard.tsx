import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Layers, MapPin } from 'lucide-react';
import { Badge, statusTone } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { Sparkline } from '@/components/ui/Sparkline';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { currentShareRules, selectPriceChange, selectProgress, usePlatform, type Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';
import { resolveImage } from '@/portal/lib/images';

export function PropertyCard({ property: p, view = 'grid' }: { property: Property; view?: 'grid' | 'list' }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const name = lang === 'bn' && p.nameBn ? p.nameBn : p.name;
  const spark = useMemo(() => (s.priceHistory[p.id] ?? []).slice(-30).map((x) => x.sell), [s.priceHistory, p.id]);
  const change = selectPriceChange(s, p.id, 'month');
  const funded = p.totalShares ? ((p.totalShares - p.sharesAvailable) / p.totalShares) * 100 : 0;
  const progress = selectProgress(p);
  const rules = currentShareRules(s);
  const hero = resolveImage(p.images[0], p.name);
  const list = view === 'list';

  return (
    <Link
      to={`/market/${p.slug}`}
      className={cn('group flex overflow-hidden rounded-xl border border-line bg-surface shadow-xs transition-shadow hover:no-underline hover:shadow-md focus-visible:outline-none focus-visible:shadow-focus', list ? 'flex-row' : 'flex-col')}
      aria-label={name}
    >
      <div className={cn('relative shrink-0 overflow-hidden bg-surface-2', list ? 'w-32 sm:w-56' : 'aspect-[16/10] w-full')}>
        <img src={hero} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          <Badge tone={statusTone(p.status)} variant="solid" size="sm">
            {t(`status.${p.status}`)}
          </Badge>
          {p.tradingFrozen && (
            <Badge tone="warn" variant="solid" size="sm">
              {t('status.frozen')}
            </Badge>
          )}
        </div>
        {!list && (
          <span className="absolute bottom-2 right-2 rounded-pill bg-black/55 px-2 py-0.5 text-2xs font-medium text-white backdrop-blur">
            {t(`portalA.market.type.${p.type}`)}
          </span>
        )}
      </div>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-3 p-4', list && 'py-3')}>
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-text">{name}</h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-text-3">{p.headline}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-2xs text-text-3">
            <MapPin className="size-3" /> {p.location.label}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <div>
            <p className="text-2xs uppercase tracking-wider text-text-3">{t('trading.sharePrice')}</p>
            <p className="font-semibold tabular text-text">{f.money(p.sharePrice)}</p>
          </div>
          <div>
            <p className="text-2xs uppercase tracking-wider text-text-3">{t('trading.buyBackPrice')}</p>
            <p className="font-medium tabular text-text-2">{f.money(p.buyBackPrice)}</p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between text-2xs text-text-3">
              <span>{t('trading.progress')}</span>
              <span className="tabular">{f.pct(funded, 0)}</span>
            </div>
            <ProgressBar value={funded} size="sm" tone={funded > 90 ? 'gold' : 'brand'} />
          </div>
          <div className="w-20 shrink-0 text-right">
            <Sparkline data={spark} height={24} width={80} aria-label={t('portalA.market.change30')} />
            <p className={cn('text-2xs font-medium tabular', change.pct >= 0 ? 'text-up' : 'text-down')}>{f.pct(change.pct, 1, true)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-text-3">
          <span className="inline-flex items-center gap-1 tabular">
            <Layers className="size-3" /> {t('trading.minShares', { n: f.digits(p.minShares) })}
          </span>
          <span className="inline-flex items-center gap-1 tabular">
            <CalendarClock className="size-3" /> {t('portalA.market.maturityMonths', { n: f.digits(rules.maturityMonths) })}
          </span>
          {p.status !== 'operational' && <span className="tabular">{t('portalA.market.built', { pct: f.pct(progress, 0) })}</span>}
        </div>
      </div>
    </Link>
  );
}
