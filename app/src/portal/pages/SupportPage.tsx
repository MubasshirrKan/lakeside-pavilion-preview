import { useMemo } from 'react';
import { usePlatform } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { Faq } from '@/portal/features/support/Faq';
import { SupportNav } from '@/portal/features/support/SupportNav';
import { CallbackForm, NewTicketForm, TicketList } from '@/portal/features/support/Tickets';
import { useDataReady, usePortalUser } from '@/portal/features/shared/usePortal';

export default function SupportPage() {
  const { t } = useT();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const list = useMemo(
    () =>
      user
        ? Object.values(state.tickets)
            .filter((x) => x.userId === user.id)
            .sort((a, b) => (b.messages[b.messages.length - 1]?.at ?? b.createdAt).localeCompare(a.messages[a.messages.length - 1]?.at ?? a.createdAt))
        : [],
    [state.tickets, user],
  );

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.support')} />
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
      <PageHeader title={t('nav.support')} subtitle={t('portalC.support.subtitle')}>
        <SupportNav />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <TicketList list={list} user={user} />
          <Faq />
        </div>
        <div className="flex flex-col gap-4">
          <NewTicketForm user={user} />
          <CallbackForm user={user} />
        </div>
      </div>
    </>
  );
}
