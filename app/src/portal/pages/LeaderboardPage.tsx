import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, EyeOff, Minus, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { auth, selectOwnRank, settingsOf, useLeaderboard, usePlatform, type LeaderboardRow } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { Tabs } from '@/components/ui/Tabs';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { resolveImage } from '@/portal/lib/images';
import { useDataReady, useFmt, usePortalUser, useResult } from '@/portal/features/shared/usePortal';

function Movement({ row }: { row: LeaderboardRow }) {
  const { t } = useT();
  const fmt = useFmt();
  if (row.previousRank === undefined) {
    return (
      <Badge tone="info" size="sm" icon={<Sparkles className="size-3" />}>
        {t('status.new')}
      </Badge>
    );
  }
  if (row.delta === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-text-3" aria-label={t('portalC.leaderboard.noChange')}>
        <Minus className="size-3.5" aria-hidden />
      </span>
    );
  }
  const up = row.delta > 0;
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium tabular', up ? 'text-up' : 'text-down')} aria-label={up ? t('portalC.leaderboard.movedUp', { n: row.delta }) : t('portalC.leaderboard.movedDown', { n: -row.delta })}>
      {up ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />}
      {fmt.number(Math.abs(row.delta))}
    </span>
  );
}

export default function LeaderboardPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const run = useResult();
  const rows = useLeaderboard(undefined, user?.id);
  const ownRank = useMemo(() => (user ? selectOwnRank(state, user.id) : undefined), [state, user]);
  const enabled = settingsOf(state).leaderboard.enabled;
  const optOut = !!user?.leaderboardOptOut;

  const toggleOptOut = (next: boolean) => {
    if (!user) return;
    run(auth.updateProfile(user.id, { leaderboardOptOut: next }), next ? t('portalC.leaderboard.hiddenNow') : t('portalC.leaderboard.visibleNow'));
  };

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('leaderboard.title')} />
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
      <PageHeader title={t('leaderboard.title')} subtitle={t('portalC.leaderboard.subtitle')}>
        <Tabs variant="segmented" size="sm" items={[{ value: 'all', label: t('portalC.leaderboard.allTime') }]} value="all" onChange={() => undefined} aria-label={t('portalC.leaderboard.period')} />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:order-2">
          <Card tone="inverse" className="relative overflow-hidden">
            <Trophy className="absolute -right-3 -top-3 size-24 opacity-10" aria-hidden />
            <p className="text-xs font-medium uppercase tracking-wide opacity-70">{t('portalC.leaderboard.yourRank')}</p>
            <p className="mt-2 font-display text-4xl font-semibold tabular">{optOut ? '—' : ownRank ? `#${fmt.number(ownRank)}` : '—'}</p>
            <p className="mt-1 text-sm opacity-80">{optOut ? t('portalC.leaderboard.youAreHidden') : ownRank ? t('portalC.leaderboard.rankOf', { n: fmt.number(rows.length) }) : t('portalC.leaderboard.notRanked')}</p>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <ShieldCheck className="size-4 text-brand" aria-hidden />
              {t('portalC.leaderboard.privacyTitle')}
            </h2>
            <p className="mt-2 text-sm text-text-2">{t('leaderboard.privacy')}</p>
            <p className="mt-1 text-sm text-text-3">{t('portalC.leaderboard.privacyDetail')}</p>
            <div className="mt-4 border-t border-line pt-4">
              <Switch labelFirst checked={optOut} onChange={toggleOptOut} label={t('leaderboard.optOut')} description={t('portalC.leaderboard.optOutHint')} />
              <Link to="/settings" className="mt-2 inline-block text-xs">
                {t('portalC.leaderboard.manageInSettings')}
              </Link>
            </div>
          </Card>
        </div>

        <Card padding="none" className="lg:order-1 lg:col-span-2">
          {!enabled ? (
            <EmptyState icon={<EyeOff />} title={t('portalC.leaderboard.disabled')} description={t('portalC.leaderboard.disabledHint')} />
          ) : rows.length === 0 ? (
            <EmptyState icon={<Trophy />} title={t('common.noResults')} description={t('common.noResultsHint')} />
          ) : (
            <ol className="divide-y divide-line" aria-label={t('leaderboard.title')}>
              {rows.map((r) => {
                const top = r.rank <= 3;
                return (
                  <li key={r.userId} className={cn('flex items-center gap-3 px-4 py-2.5 sm:px-5', r.isYou && 'bg-brand-soft/60')} aria-current={r.isYou ? 'true' : undefined}>
                    <span
                      className={cn(
                        'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular',
                        r.rank === 1 ? 'bg-gold text-ink' : r.rank === 2 ? 'bg-surface-3 text-text' : r.rank === 3 ? 'bg-accent-soft text-accent' : 'text-text-3',
                      )}
                    >
                      {fmt.number(r.rank)}
                    </span>
                    <Avatar name={r.name} src={resolveImage(r.avatarUrl, r.name)} size={top ? 'md' : 'sm'} />
                    <span className={cn('min-w-0 flex-1 truncate text-sm', top ? 'font-semibold' : 'font-medium')}>
                      {r.name}
                      {r.isYou && <span className="ml-2 text-xs font-normal text-brand"> ({t('portalC.leaderboard.you')})</span>}
                    </span>
                    <Movement row={r} />
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}
