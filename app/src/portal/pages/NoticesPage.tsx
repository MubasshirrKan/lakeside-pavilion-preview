import { useMemo, useState } from 'react';
import { Building2, CalendarClock, Megaphone, Pin } from 'lucide-react';
import { selectNotices, usePlatform, useProperties, type Notice } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { PillNav } from '@/components/ui/PillNav';
import { Select } from '@/components/ui/Select';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { CommunityNav } from '@/portal/features/community/CommunityNav';
import { useSeenNotices } from '@/portal/features/community/useSeenNotices';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

type SourceFilter = 'all' | Notice['source'];
const SOURCE_TONE: Record<Notice['source'], 'warn' | 'info' | 'brand'> = { maintenance: 'warn', property_management: 'info', admin: 'brand' };

export default function NoticesPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const properties = useProperties();
  const [property, setProperty] = useState<string>('');
  const [source, setSource] = useState<SourceFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const { seen, markSeen } = useSeenNotices(user?.id);

  const all = useMemo(() => selectNotices(state), [state]);
  const notices = useMemo(
    () => selectNotices(state, property || undefined).filter((n) => source === 'all' || n.source === source),
    [state, property, source],
  );
  const unread = all.filter((n) => !seen.has(n.id)).length;
  const open = openId ? state.notices[openId] : undefined;
  const propertyName = (id?: string) => {
    const p = id ? state.properties[id] : undefined;
    return p ? (lang === 'bn' && p.nameBn ? p.nameBn : p.name) : t('portalC.notices.allProperties');
  };
  const title = (n: Notice) => (lang === 'bn' && n.titleBn ? n.titleBn : n.title);
  const body = (n: Notice) => (lang === 'bn' && n.bodyBn ? n.bodyBn : n.body);

  const show = (n: Notice) => {
    setOpenId(n.id);
    markSeen([n.id]);
  };

  if (!ready) {
    return (
      <>
        <PageHeader title={t('nav.notices')} />
        <div className="grid gap-3" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('nav.notices')}
        subtitle={t('portalC.notices.subtitle')}
        meta={unread ? <Badge tone="accent" dot>{t('portalC.notices.unread', { n: unread })}</Badge> : undefined}
        actions={
          <Button variant="secondary" size="sm" onClick={() => markSeen(all.map((n) => n.id))} disabled={!unread}>
            {t('notifications.markAllRead')}
          </Button>
        }
      >
        <CommunityNav unreadNotices={unread} />
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PillNav
          aria-label={t('portalC.notices.source')}
          size="sm"
          value={source}
          onChange={(v) => setSource(v)}
          items={[
            { value: 'all', label: t('portalC.notices.sourceAll') },
            { value: 'maintenance', label: t('community.noticeFrom.maintenance') },
            { value: 'property_management', label: t('community.noticeFrom.property_management') },
            { value: 'admin', label: t('community.noticeFrom.admin') },
          ]}
        />
        <Select
          aria-label={t('portalC.notices.filterProperty')}
          size="sm"
          wrapperClassName="sm:w-64"
          value={property}
          onChange={(v) => setProperty(v)}
          placeholder={t('portalC.notices.allProperties')}
          options={properties.map((p) => ({ value: p.id, label: lang === 'bn' && p.nameBn ? p.nameBn : p.name }))}
        />
      </div>

      {notices.length === 0 ? (
        <EmptyState icon={<Megaphone />} title={t('portalC.notices.noNotices')} description={t('portalC.notices.noNoticesHint')} />
      ) : (
        <ul className="flex flex-col gap-2" role="list">
          {notices.map((n) => {
            const isUnread = !seen.has(n.id);
            return (
              <li key={n.id}>
                <Card
                  interactive
                  padding="sm"
                  role="button"
                  tabIndex={0}
                  onClick={() => show(n)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      show(n);
                    }
                  }}
                  className={cn('flex gap-3', n.pinned && 'border-brand/40')}
                  aria-label={title(n)}
                >
                  <span className={cn('mt-2 size-2 shrink-0 rounded-full', isUnread ? 'bg-accent' : 'bg-transparent')} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {n.pinned && (
                        <Badge tone="brand" size="sm" icon={<Pin className="size-3" />}>
                          {t('community.pinned')}
                        </Badge>
                      )}
                      <Badge tone={SOURCE_TONE[n.source]} size="sm" variant="outline">
                        {t(`community.noticeFrom.${n.source}`)}
                      </Badge>
                      {n.propertyId && (
                        <span className="inline-flex items-center gap-1 text-xs text-text-3">
                          <Building2 className="size-3" aria-hidden />
                          {propertyName(n.propertyId)}
                        </span>
                      )}
                    </div>
                    <h3 className={cn('mt-1.5 text-sm leading-snug', isUnread ? 'font-semibold text-text' : 'font-medium text-text-2')}>{title(n)}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-text-3">{body(n)}</p>
                  </div>
                  <time dateTime={n.publishedAt} className="shrink-0 text-xs text-text-3">
                    {fmt.date(n.publishedAt, 'short')}
                  </time>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? title(open) : undefined} size="md">
        {open && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {open.pinned && (
                <Badge tone="brand" size="sm" icon={<Pin className="size-3" />}>
                  {t('community.pinned')}
                </Badge>
              )}
              <Badge tone={SOURCE_TONE[open.source]} size="sm" variant="outline">
                {t(`community.noticeFrom.${open.source}`)}
              </Badge>
              {open.propertyId && <Badge tone="neutral" size="sm">{propertyName(open.propertyId)}</Badge>}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-text">{body(open)}</p>
            <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
              <div>
                <dt className="text-text-3">{t('portalC.notices.published')}</dt>
                <dd className="mt-0.5 font-medium">{fmt.dateTime(open.publishedAt)}</dd>
              </div>
              {open.expiresAt && (
                <div>
                  <dt className="flex items-center gap-1 text-text-3">
                    <CalendarClock className="size-3" aria-hidden />
                    {t('portalC.notices.expires')}
                  </dt>
                  <dd className="mt-0.5 font-medium">{fmt.date(open.expiresAt)}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </Drawer>
    </>
  );
}
