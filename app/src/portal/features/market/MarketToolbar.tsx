import { LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NumberField } from '@/components/ui/NumberField';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { useT } from '@/i18n/useT';
import type { PropertyStatus, PropertyType } from '@/data/types';
import { usePrefs } from '@/i18n/prefs';

export type MarketSort = 'featured' | 'price_asc' | 'price_desc' | 'change_desc' | 'funded_desc' | 'newest';
export type MarketView = 'grid' | 'list';

export interface MarketFilters {
  q: string;
  type: PropertyType | '';
  status: PropertyStatus | '';
  minPrice: number | null;
  maxPrice: number | null;
  sort: MarketSort;
  view: MarketView;
}

export const DEFAULT_FILTERS: MarketFilters = { q: '', type: '', status: '', minPrice: null, maxPrice: null, sort: 'featured', view: 'grid' };

const TYPES: PropertyType[] = ['suite', 'apartment', 'retail', 'restaurant', 'gym', 'pool', 'lobby', 'conference'];
const STATUSES: PropertyStatus[] = ['planning', 'under_construction', 'operational', 'sold_out'];

export function MarketToolbar({ value, onChange, count, open, onToggle }: { value: MarketFilters; onChange: (v: MarketFilters) => void; count: number; open: boolean; onToggle: () => void }) {
  const { t, lang } = useT();
  const { currency } = usePrefs();
  const set = <K extends keyof MarketFilters>(k: K, v: MarketFilters[K]) => onChange({ ...value, [k]: v });
  const active = [value.type, value.status, value.minPrice, value.maxPrice].filter((x) => x !== '' && x !== null).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={value.q} onChange={(q) => set('q', q)} placeholder={t('portalA.market.searchPlaceholder')} debounce={150} wrapperClassName="min-w-0 flex-1 basis-56" aria-label={t('common.search')} />
        <Select<MarketSort>
          value={value.sort}
          onChange={(v) => set('sort', v)}
          aria-label={t('common.sort')}
          options={[
            { value: 'featured', label: t('portalA.market.sort.featured') },
            { value: 'price_asc', label: t('portalA.market.sort.priceAsc') },
            { value: 'price_desc', label: t('portalA.market.sort.priceDesc') },
            { value: 'change_desc', label: t('portalA.market.sort.changeDesc') },
            { value: 'funded_desc', label: t('portalA.market.sort.fundedDesc') },
            { value: 'newest', label: t('portalA.market.sort.newest') },
          ]}
          wrapperClassName="basis-44"
        />
        <Button variant={open || active ? 'primary' : 'secondary'} icon={<SlidersHorizontal />} onClick={onToggle} aria-expanded={open}>
          {t('common.filter')}
          {active ? ` (${active})` : ''}
        </Button>
        <div className="ml-auto inline-flex rounded-md border border-line p-0.5" role="group" aria-label={t('portalA.market.view')}>
          <Button variant={value.view === 'grid' ? 'secondary' : 'ghost'} size="sm" iconOnly aria-label={t('portalA.market.gridView')} aria-pressed={value.view === 'grid'} icon={<LayoutGrid />} onClick={() => set('view', 'grid')} />
          <Button variant={value.view === 'list' ? 'secondary' : 'ghost'} size="sm" iconOnly aria-label={t('portalA.market.listView')} aria-pressed={value.view === 'list'} icon={<List />} onClick={() => set('view', 'list')} />
        </div>
      </div>
      {open && (
        <div className="grid gap-3 rounded-lg border border-line bg-surface-2/50 p-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={value.type} onChange={(v) => set('type', v as PropertyType)} label={t('portalA.market.filterType')} placeholder={t('common.all')} options={TYPES.map((v) => ({ value: v, label: t(`portalA.market.type.${v}`) }))} />
          <Select value={value.status} onChange={(v) => set('status', v as PropertyStatus)} label={t('portalA.market.filterStatus')} placeholder={t('common.all')} options={STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))} />
          <NumberField label={t('portalA.market.minPrice')} value={value.minPrice} onChange={(v) => set('minPrice', v)} currency={currency} min={0} />
          <NumberField label={t('portalA.market.maxPrice')} value={value.maxPrice} onChange={(v) => set('maxPrice', v)} currency={currency} min={0} />
          <div className="flex items-end">
            <Button variant="ghost" icon={<X />} onClick={() => onChange({ ...DEFAULT_FILTERS, q: value.q, view: value.view, sort: value.sort })} fullWidth>
              {t('common.clear')}
            </Button>
          </div>
        </div>
      )}
      <p className="text-xs text-text-3 tabular" aria-live="polite">
        {t('portalA.market.results', { n: lang === 'bn' ? String(count) : String(count) })}
      </p>
    </div>
  );
}
