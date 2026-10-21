import { MessageCircle, Phone, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import type { Property } from '@/data/types';
import { useContactSettings } from '@/portal/lib/dataAdapter';

export function ContactStrip({ property, onCallback }: { property: Property; onCallback: () => void }) {
  const { t } = useT();
  const c = useContactSettings();
  const phone = c?.phone ?? '';
  const wa = (c?.whatsapp ?? phone).replace(/[^\d]/g, '');
  const waText = encodeURIComponent(t('portalA.listing.contact.waMessage', { name: property.name }));
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-text">{t('portalA.listing.contact.title')}</p>
        <p className="text-xs text-text-3">{t('portalA.listing.contact.hint')}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex">
        <a href={`tel:${phone}`} className="hover:no-underline">
          <Button variant="secondary" size="sm" icon={<Phone />} fullWidth>
            {t('portalA.listing.contact.call')}
          </Button>
        </a>
        <a href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noreferrer" className="hover:no-underline">
          <Button variant="secondary" size="sm" icon={<MessageCircle />} fullWidth>
            WhatsApp
          </Button>
        </a>
        <Button variant="primary" size="sm" icon={<PhoneCall />} onClick={onCallback}>
          {t('portalA.listing.contact.callback')}
        </Button>
      </div>
    </div>
  );
}
