import { Car, MapPin, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import type { Property } from '@/data/types';
import { useContactSettings, useFmt } from '@/portal/lib/dataAdapter';
import { mapImage } from '@/portal/lib/images';

export function LocationTab({ property: p }: { property: Property }) {
  const { t } = useT();
  const f = useFmt();
  const contact = useContactSettings();
  const maps = `https://www.google.com/maps/search/?api=1&query=${p.location.lat},${p.location.lng}`;
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="relative overflow-hidden rounded-xl border border-line bg-surface-2 lg:col-span-3">
        <img src={mapImage()} alt={t('portalA.listing.mapAlt', { label: p.location.label })} className="aspect-[4/3] w-full object-cover" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-brand drop-shadow" aria-hidden>
          <MapPin className="size-9 fill-surface" />
        </span>
        <span className="absolute bottom-2 left-2 rounded-pill bg-black/55 px-2 py-0.5 text-2xs text-white backdrop-blur">{t('portalA.listing.mapPlaceholder')}</span>
      </div>
      <div className="flex flex-col gap-4 lg:col-span-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-text-3">{t('portalA.listing.address')}</p>
          <p className="mt-1 text-sm font-medium text-text">{p.location.label}</p>
          <p className="text-xs text-text-3 tabular">
            {p.location.lat.toFixed(5)}, {p.location.lng.toFixed(5)}
          </p>
          {contact?.officeAddress && <p className="mt-2 text-xs text-text-2">{t('portalA.listing.salesLounge')}: {contact.officeAddress}</p>}
        </div>
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-3">
            <Car className="size-3.5" /> {t('portalA.listing.travelTimes')}
          </p>
          <ul className="mt-2 flex flex-col divide-y divide-line rounded-lg border border-line">
            {p.location.travelTimes.map((tt) => (
              <li key={tt.to} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="text-text-2">{tt.to.replace(/\s*\(approx\.\)/i, '')}</span>
                <span className="shrink-0 font-medium tabular text-text">~{f.digits(tt.minutes)} {t('common.minutes')}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-2xs text-text-3">{t('portalA.listing.travelApprox')}</p>
        </div>
        <a href={maps} target="_blank" rel="noreferrer" className="hover:no-underline">
          <Button variant="secondary" icon={<Navigation />} fullWidth>
            {t('portalA.listing.openMaps')}
          </Button>
        </a>
      </div>
    </div>
  );
}
