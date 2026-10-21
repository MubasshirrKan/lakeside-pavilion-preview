import { Building2, Check, Eye } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { useFmt, type UnitOffer } from '@/portal/lib/dataAdapterB';
import type { Property } from '@/data';
import { propertyName } from '@/portal/lib/dataAdapterB';

export function UnitsList({ property, units, onBook, disabled }: { property: Property; units: UnitOffer[]; onBook: (u: UnitOffer) => void; disabled?: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  return (
    <Card padding="none">
      <div className="flex items-start gap-3 border-b border-line p-4">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand" aria-hidden><Building2 className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold text-text">{propertyName(property, lang)}</h2>
          <p className="text-xs text-text-3">{property.headline}</p>
        </div>
        <Badge tone="neutral" size="sm">{t('portalB.buyUnit.unitsAvailable', { n: units.filter((u) => !u.booked).length })}</Badge>
      </div>
      <ul className="divide-y divide-line">
        {units.map((u) => (
          <li key={u.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text">{u.label}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-text-3 tabular">
                <span>{t('portalB.buyUnit.sqft', { n: fmt.num(u.areaSqft) })}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1"><Eye className="size-3" aria-hidden />{t(`portalB.buyUnit.view.${u.view}`)}</span>
                <span>·</span>
                <span>{t('portalB.buyUnit.perSqft', { price: fmt.bdt(Math.round(u.price / u.areaSqft)) })}</span>
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <p className="tabular text-base font-semibold text-text">{fmt.money(u.price, { short: true })}</p>
              {u.booked ? (
                <Badge tone="accent" icon={<Check />}>{t('portalB.buyUnit.booked')}</Badge>
              ) : (
                <Button size="sm" disabled={disabled} onClick={() => onBook(u)}>{t('portalB.buyUnit.book')}</Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
