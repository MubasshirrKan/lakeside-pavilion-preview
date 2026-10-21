import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { StatGrid } from '@/components/ui/StatGrid';
import { useT } from '@/i18n/useT';
import { currentShareRules, useStore, type Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function OverviewTab({ property: p }: { property: Property }) {
  const { t } = useT();
  const f = useFmt();
  const rules = useStore((st) => currentShareRules(st.state));
  const sold = p.totalShares - p.sharesAvailable;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-text">{p.headline}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-text-2">{p.description}</p>
      </div>
      <StatGrid
        columns={4}
        size="sm"
        items={[
          { label: t('portalA.listing.area'), value: `${f.number(p.areaSqft)} ${t('portalA.listing.sqft')}` },
          { label: t('portalA.listing.floors'), value: p.floors ?? '—' },
          { label: t('trading.valuation'), value: f.money(p.valuation, { short: true }), hint: `${t('portalA.listing.asOf')} ${f.date(p.valuationDate)}` },
          { label: t('portalA.listing.totalShares'), value: f.number(p.totalShares), hint: `${f.number(sold)} ${t('trading.sold').toLowerCase()} · ${f.number(p.sharesAvailable)} ${t('trading.available').toLowerCase()}` },
          { label: t('trading.sharePrice'), value: f.money(p.sharePrice), tone: 'brand' },
          { label: t('trading.buyBackPrice'), value: f.money(p.buyBackPrice), hint: `${t('trading.spread')} ${f.pct(((p.sharePrice - p.buyBackPrice) / p.sharePrice) * 100, 1)}` },
          { label: t('trading.maturity'), value: t('portalA.market.maturityMonths', { n: f.digits(rules.maturityMonths) }), hint: t('portalA.listing.minHold', { days: f.digits(rules.minHoldDays) }) },
          { label: t('portalA.listing.perInvestor'), value: f.number(p.maxSharesPerInvestor), hint: t('trading.minShares', { n: f.digits(p.minShares) }) },
        ]}
      />
      <div>
        <h3 className="mb-2 text-sm font-medium text-text">{t('portalA.listing.amenities')}</h3>
        <div className="flex flex-wrap gap-2">
          {p.amenities.map((a) => (
            <Badge key={a} tone="neutral" variant="outline" icon={<Check className="size-3" />}>
              {a}
            </Badge>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-line bg-surface-2/50 p-4 text-xs text-text-3">
        <p className="font-medium text-text-2">{t('portalA.listing.howSharesWork')}</p>
        <p className="mt-1">{t('portalA.listing.howSharesWorkBody', { months: f.digits(rules.maturityMonths), days: f.digits(rules.minHoldDays) })}</p>
      </div>
    </div>
  );
}
