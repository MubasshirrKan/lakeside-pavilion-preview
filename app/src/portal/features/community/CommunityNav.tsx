import { Megaphone, MessageSquare, Vote } from 'lucide-react';
import { PillNav } from '@/components/ui/PillNav';
import { useT } from '@/i18n/useT';

export function CommunityNav({ unreadNotices }: { unreadNotices?: number }) {
  const { t } = useT();
  return (
    <PillNav
      aria-label={t('nav.community')}
      size="sm"
      className="mb-4"
      items={[
        { value: 'feed', label: t('community.feed'), icon: <MessageSquare className="size-3.5" />, to: '/community', end: true },
        { value: 'notices', label: t('nav.notices'), icon: <Megaphone className="size-3.5" />, to: '/community/notices', count: unreadNotices || undefined },
        { value: 'elections', label: t('nav.elections'), icon: <Vote className="size-3.5" />, to: '/community/elections' },
      ]}
    />
  );
}
