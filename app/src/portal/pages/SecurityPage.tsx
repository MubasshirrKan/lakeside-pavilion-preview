import { PageHeader } from '@/components/layout/PageHeader';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { ChangePasswordCard, DevicesCard, LogoutEverywhereCard, TwoFactorCard } from '@/portal/features/settings/SecurityParts';
import { useDataReady, usePortalUser } from '@/portal/features/shared/usePortal';

export default function SecurityPage() {
  const { t } = useT();
  const ready = useDataReady();
  const user = usePortalUser();

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.security')} />
        <div className="grid gap-4 lg:grid-cols-2" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.security')} subtitle={t('portalC.security.subtitle')} breadcrumbs={[{ label: t('nav.settings'), to: '/settings' }, { label: t('nav.security') }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <TwoFactorCard user={user} />
          <DevicesCard />
        </div>
        <div className="flex flex-col gap-4">
          <ChangePasswordCard />
          <LogoutEverywhereCard />
        </div>
      </div>
    </>
  );
}
