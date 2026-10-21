import { BookOpen, LifeBuoy, MapPin } from 'lucide-react';
import { PillNav } from '@/components/ui/PillNav';
import { useT } from '@/i18n/useT';

export function SupportNav() {
  const { t } = useT();
  return (
    <PillNav
      aria-label={t('nav.support')}
      size="sm"
      className="mb-4"
      items={[
        { value: 'support', label: t('nav.support'), icon: <LifeBuoy className="size-3.5" />, to: '/support', end: true },
        { value: 'guide', label: t('nav.guide'), icon: <BookOpen className="size-3.5" />, to: '/support/guide' },
        { value: 'contact', label: t('nav.contact'), icon: <MapPin className="size-3.5" />, to: '/contact' },
      ]}
    />
  );
}
