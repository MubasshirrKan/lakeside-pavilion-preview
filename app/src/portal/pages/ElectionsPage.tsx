import { useMemo } from 'react';
import { Crown, Vote } from 'lucide-react';
import { daysBetween, ELECTION_RULES, usePlatform, type Election } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { CommunityNav } from '@/portal/features/community/CommunityNav';
import { CandidateList, EligibilityCard, ElectionHeader, RulesPanel, SelfNominateForm, type Eligibility } from '@/portal/features/community/ElectionParts';
import { resolveImage } from '@/portal/lib/images';
import { displayName, useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

export default function ElectionsPage() {
  const { t } = useT();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();

  const { current, past } = useMemo(() => {
    const all = Object.values(state.elections).sort((a, b) => b.votingClosesAt.localeCompare(a.votingClosesAt));
    const open = all.find((e) => e.status !== 'closed');
    const closed = all.filter((e) => e.status === 'closed');
    return { current: open ?? closed[0], past: closed.filter((e) => e.winnerId) };
  }, [state.elections]);

  const eligibleCount = useMemo(() => Object.values(state.users).filter((u) => u.kyc.status === 'approved').length, [state.users]);

  const eligibility = useMemo<Eligibility>(() => {
    if (!user) return { kycApproved: false, holdingDays: -1, canVote: false, canStand: false, hasVoted: false, isCandidate: false };
    let earliest: string | undefined;
    for (const l of Object.values(state.lots)) if (l.userId === user.id && l.status !== 'sold' && (!earliest || l.purchasedAt < earliest)) earliest = l.purchasedAt;
    const holdingDays = earliest ? daysBetween(earliest, new Date().toISOString()) : -1;
    const kycApproved = user.kyc.status === 'approved';
    const hasVoted = !!current && current.votedUserIds.includes(user.id);
    return {
      kycApproved,
      holdingDays,
      canVote: kycApproved && holdingDays >= ELECTION_RULES.voterMinHoldDays && !!current && current.status === 'voting' && !hasVoted,
      canStand: kycApproved && holdingDays >= ELECTION_RULES.candidateMinHoldDays,
      hasVoted,
      isCandidate: !!current && current.candidates.some((c) => c.userId === user.id),
    };
  }, [user, state.lots, current]);

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.elections')} />
        <div className="grid gap-4" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.elections')} subtitle={t('portalC.elections.subtitle')}>
        <CommunityNav />
      </PageHeader>
      {!current ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <EmptyState icon={<Vote />} title={t('portalC.elections.noElection')} description={t('portalC.elections.noElectionHint')} />
          </div>
          <RulesPanel />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <ElectionHeader election={current} eligibleCount={eligibleCount} />
            <SelfNominateForm election={current} user={user} e={eligibility} />
            <CandidateList election={current} user={user} e={eligibility} />
          </div>
          <div className="flex flex-col gap-4">
            <EligibilityCard e={eligibility} election={current} />
            <RulesPanel />
            <PastLeaders past={past} />
          </div>
        </div>
      )}
    </>
  );
}

function PastLeaders({ past }: { past: Election[] }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const users = usePlatform().users;
  return (
      <Card>
        <h2 className="flex items-center gap-2 font-display text-base font-semibold">
          <Crown className="size-4 text-accent" aria-hidden />
          {t('portalC.elections.pastLeaders')}
        </h2>
        {past.length === 0 ? (
          <p className="mt-2 text-sm text-text-3">{t('portalC.elections.noPastLeaders')}</p>
        ) : (
          <ul className="mt-3 space-y-3" role="list">
            {past.map((e) => {
              const w = e.winnerId ? users[e.winnerId] : undefined;
              const name = displayName(w, lang);
              return (
                <li key={e.id} className="flex items-center gap-3">
                  <Avatar name={name || '?'} src={resolveImage(w?.avatarUrl, name)} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="text-xs text-text-3">
                      {e.title} · {e.termEndsAt ? t('portalC.elections.termEnds', { date: fmt.date(e.termEndsAt) }) : fmt.date(e.votingClosesAt)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
  );
}
