import { PageHeader } from '@/components/layout/PageHeader';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { NotificationPrefs } from '@/portal/features/notifications/NotificationPrefs';
import { LeaderboardCard, NomineeCard, PayoutAccountCard, SecurityLinkCard } from '@/portal/features/settings/AccountCards';
import { ProfileForm } from '@/portal/features/settings/ProfileForm';
import { useDataReady, usePortalUser } from '@/portal/features/shared/usePortal';

export default function SettingsPage() {
  const { t } = useT();
  const ready = useDataReady();
  const user = usePortalUser();

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.settings')} />
        <div className="grid gap-4 lg:grid-cols-3" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.settings')} subtitle={t('portalC.settings.subtitle')} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <ProfileForm user={user} />
          <div className="grid gap-4 sm:grid-cols-2">
            <PayoutAccountCard user={user} />
            <NomineeCard user={user} />
          </div>
          <NotificationPrefs user={user} />
        </div>
        <div className="flex flex-col gap-4">
          <SecurityLinkCard user={user} />
          <LeaderboardCard user={user} />
        </div>
      </div>
    </>
  );
}
