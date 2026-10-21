import { useMemo, useState } from 'react';
import { Hash, Users } from 'lucide-react';
import { canTrade, selectFeed, selectNotices, usePlatform, useProperties, type Post } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { CommunityNav } from '@/portal/features/community/CommunityNav';
import { Composer, FeedList } from '@/portal/features/community/Feed';
import { PollsWidget } from '@/portal/features/community/PollsWidget';
import { useSeenNotices } from '@/portal/features/community/useSeenNotices';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

export default function CommunityPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const properties = useProperties();
  const [channel, setChannel] = useState<Post['channel']>('general');
  const { seen } = useSeenNotices(user?.id);

  const channels = useMemo(() => {
    const approved = Object.values(state.users).filter((u) => u.kyc.status === 'approved').length;
    const holders = new Map<string, Set<string>>();
    for (const lot of Object.values(state.lots)) {
      if (lot.status === 'sold') continue;
      if (!holders.has(lot.propertyId)) holders.set(lot.propertyId, new Set());
      holders.get(lot.propertyId)!.add(lot.userId);
    }
    return [
      { id: 'general' as const, name: t('community.general'), members: approved },
      ...properties.map((p) => ({ id: p.id, name: lang === 'bn' && p.nameBn ? p.nameBn : p.name, members: holders.get(p.id)?.size ?? 0 })),
    ];
  }, [state.users, state.lots, properties, lang, t]);

  const posts = useMemo(() => selectFeed(state, channel), [state, channel]);
  const polls = useMemo(() => Object.values(state.polls).sort((a, b) => a.closesAt.localeCompare(b.closesAt)), [state.polls]);
  const unreadNotices = useMemo(() => selectNotices(state).filter((n) => !seen.has(n.id)).length, [state, seen]);
  const canPost = canTrade(user);
  const active = channels.find((c) => c.id === channel) ?? channels[0];

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.community')} />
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
      <PageHeader title={t('nav.community')} subtitle={t('portalC.community.subtitle')}>
        <CommunityNav unreadNotices={unreadNotices} />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_300px]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="lg:hidden">
            <Tabs
              aria-label={t('community.channels')}
              variant="pills"
              size="sm"
              items={channels.map((c) => ({ value: c.id, label: c.name }))}
              value={channel}
              onChange={(v) => setChannel(v)}
            />
          </div>
          <Card padding="sm" className="hidden lg:block">
            <p className="px-2 pb-2 text-xs font-medium uppercase tracking-wide text-text-3">{t('community.channels')}</p>
            <ul className="space-y-0.5" role="list">
              {channels.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setChannel(c.id)}
                    aria-current={c.id === channel ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:shadow-focus',
                      c.id === channel ? 'bg-brand-soft font-medium text-brand' : 'text-text-2 hover:bg-surface-2 hover:text-text',
                    )}
                  >
                    <Hash className="size-3.5 shrink-0 opacity-70" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <span className="tabular text-2xs text-text-3">{fmt.number(c.members)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </aside>

        <section className="flex min-w-0 flex-col gap-3" aria-label={t('community.feed')}>
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="flex items-center gap-1.5 font-display text-base font-semibold">
              <Hash className="size-4 text-text-3" aria-hidden />
              {active.name}
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-text-3">
              <Users className="size-3.5" aria-hidden />
              {t('portalC.community.members', { n: fmt.number(active.members) })}
            </span>
          </div>
          <Composer user={user} channel={channel} canPost={canPost} />
          <FeedList posts={posts} user={user} canPost={canPost} />
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <PollsWidget polls={polls} user={user} canVote={canPost} />
        </aside>
      </div>
    </>
  );
}
