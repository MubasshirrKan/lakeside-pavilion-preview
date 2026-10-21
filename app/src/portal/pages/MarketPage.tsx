import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { usePrefs } from '@/i18n/prefs';
import { format, selectPriceChange, usePlatform, useProperties } from '@/data';
import { useDataReady } from '@/portal/lib/dataAdapter';
import { DEFAULT_FILTERS, MarketToolbar, type MarketFilters } from '@/portal/features/market/MarketToolbar';
import { PropertyCard } from '@/portal/features/market/PropertyCard';

const FILTER_KEY = 'lp.portalA.marketFilters';

function loadFilters(): MarketFilters {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    return raw ? { ...DEFAULT_FILTERS, ...(JSON.parse(raw) as Partial<MarketFilters>), q: '' } : DEFAULT_FILTERS;
  } catch {
    return DEFAULT_FILTERS;
  }
}

export default function MarketPage() {
  const { t } = useT();
  const { currency } = usePrefs();
  const ready = useDataReady();
  const s = usePlatform();
  const properties = useProperties();
  const [filters, setFiltersState] = useState<MarketFilters>(loadFilters);
  const [open, setOpen] = useState(false);
  const setFilters = (v: MarketFilters) => {
    setFiltersState(v);
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ ...v, q: '' }));
    } catch {
      /* ignore */
    }
  };

  const rows = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const toBdt = (v: number | null) => (v === null ? null : currency === 'USD' ? format.fromUsd(v) : v);
    const min = toBdt(filters.minPrice);
    const max = toBdt(filters.maxPrice);
    const list = properties.filter((p) => {
      if (filters.type && p.type !== filters.type) return false;
      if (filters.status && p.status !== filters.status) return false;
      if (min !== null && p.sharePrice < min) return false;
      if (max !== null && p.sharePrice > max) return false;
      if (q && !`${p.name} ${p.nameBn ?? ''} ${p.headline} ${p.type} ${p.location.label} ${p.amenities.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const funded = (p: (typeof list)[number]) => (p.totalShares ? (p.totalShares - p.sharesAvailable) / p.totalShares : 0);
    switch (filters.sort) {
      case 'price_asc':
        return list.sort((a, b) => a.sharePrice - b.sharePrice);
      case 'price_desc':
        return list.sort((a, b) => b.sharePrice - a.sharePrice);
      case 'change_desc':
        return list.sort((a, b) => selectPriceChange(s, b.id, 'month').pct - selectPriceChange(s, a.id, 'month').pct);
      case 'funded_desc':
        return list.sort((a, b) => funded(b) - funded(a));
      case 'newest':
        return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      default:
        return list.sort((a, b) => Number(b.status === 'under_construction') - Number(a.status === 'under_construction') || b.sharesAvailable - a.sharesAvailable);
    }
  }, [properties, filters, currency, s]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader compact title={t('nav.market')} subtitle={t('portalA.market.subtitle')} />
      <MarketToolbar value={filters} onChange={setFilters} count={rows.length} open={open} onToggle={() => setOpen((v) => !v)} />
      {!ready ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={t('portalA.market.emptyTitle')} description={t('portalA.market.emptyHint')} action={<Button onClick={() => setFilters(DEFAULT_FILTERS)}>{t('common.clear')}</Button>} />
      ) : (
        <div className={filters.view === 'grid' ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'flex flex-col gap-3'}>
          {rows.map((p) => (
            <PropertyCard key={p.id} property={p} view={filters.view} />
          ))}
        </div>
      )}
    </div>
  );
}
