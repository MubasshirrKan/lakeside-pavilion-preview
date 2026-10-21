import { useMemo, useState } from 'react';
import { Bell, CheckCheck, Mail, MessageSquare } from 'lucide-react';
import { notifications, selectNotifications, settingsOf, usePlatform, type NotificationChannel, type NotificationLog } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { PillNav } from '@/components/ui/PillNav';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { NotificationPrefs } from '@/portal/features/notifications/NotificationPrefs';
import { useDataReady, useFmt, usePortalUser, useResult } from '@/portal/features/shared/usePortal';

type Filter = 'all' | NotificationChannel;
const ICON: Record<NotificationChannel, typeof Bell> = { in_app: Bell, email: Mail, sms: MessageSquare };
const PAGE = 20;

export default function NotificationsPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const run = useResult();
  const [filter, setFilter] = useState<Filter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);

  const all = useMemo(() => (user ? selectNotifications(state, user.id) : []), [state, user]);
  const list = useMemo(() => all.filter((n) => (filter === 'all' || n.channel === filter) && (!unreadOnly || (n.channel === 'in_app' && !n.read))), [all, filter, unreadOnly]);
  const unread = all.filter((n) => n.channel === 'in_app' && !n.read).length;
  const counts = useMemo(() => ({ in_app: all.filter((n) => n.channel === 'in_app').length, email: all.filter((n) => n.channel === 'email').length, sms: all.filter((n) => n.channel === 'sms').length }), [all]);
  const open = openId ? all.find((n) => n.id === openId) : undefined;
  const contact = settingsOf(state).contact;

  const show = (n: NotificationLog) => {
    setOpenId(n.id);
    if (n.channel === 'in_app' && !n.read && user) notifications.markRead(user.id, [n.id]);
  };
  const markAll = () => user && run(notifications.markRead(user.id), t('portalC.notifications.allRead'));
  const channelLabel = (c: NotificationChannel) => (c === 'in_app' ? t('notifications.inApp') : c === 'email' ? t('notifications.email') : t('notifications.sms'));

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('notifications.title')} />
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
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('portalC.notifications.subtitle')}
        meta={unread ? <Badge tone="accent" dot>{t('portalC.notifications.unreadCount', { n: unread })}</Badge> : undefined}
        actions={
          <Button variant="secondary" size="sm" icon={<CheckCheck />} onClick={markAll} disabled={!unread}>
            {t('notifications.markAllRead')}
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <PillNav
              aria-label={t('portalC.notifications.filterChannel')}
              size="sm"
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setLimit(PAGE);
              }}
              items={[
                { value: 'all', label: t('common.all'), count: all.length },
                { value: 'in_app', label: t('notifications.inApp'), icon: <Bell className="size-3.5" />, count: counts.in_app },
                { value: 'email', label: t('notifications.email'), icon: <Mail className="size-3.5" />, count: counts.email },
                { value: 'sms', label: t('notifications.sms'), icon: <MessageSquare className="size-3.5" />, count: counts.sms },
              ]}
            />
            <Switch size="sm" checked={unreadOnly} onChange={setUnreadOnly} label={t('portalC.notifications.unreadOnly')} />
          </div>

          <Card padding="none">
            {list.length === 0 ? (
              <EmptyState icon={<Bell />} title={t('notifications.empty')} description={t('portalC.notifications.emptyHint')} />
            ) : (
              <ul className="divide-y divide-line" role="list">
                {list.slice(0, limit).map((n) => {
                  const Icon = ICON[n.channel];
                  const isUnread = n.channel === 'in_app' && !n.read;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => show(n)}
                        className={cn('flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:shadow-focus sm:px-5', isUnread && 'bg-brand-soft/40')}
                      >
                        <span className={cn('mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md', n.channel === 'email' ? 'bg-info-soft text-info' : n.channel === 'sms' ? 'bg-success-soft text-success' : 'bg-brand-soft text-brand')} aria-label={channelLabel(n.channel)}>
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn('block truncate text-sm', isUnread ? 'font-semibold text-text' : 'font-medium text-text-2')}>{n.subject ?? n.body}</span>
                          <span className="mt-0.5 block line-clamp-1 text-xs text-text-3">{n.body}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <time dateTime={n.sentAt} className="text-xs text-text-3">
                            {fmt.relative(n.sentAt)}
                          </time>
                          {isUnread ? <span className="size-2 rounded-full bg-accent" aria-label={t('portalC.notifications.unread')} /> : n.status !== 'sent' ? <Badge tone={statusTone(n.status)} size="sm">{t(`status.${n.status}`)}</Badge> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {list.length > limit && (
              <div className="border-t border-line p-3 text-center">
                <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                  {t('common.showMore')}
                </Button>
              </div>
            )}
          </Card>
        </div>
        <NotificationPrefs user={user} />
      </div>

      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? channelLabel(open.channel) : undefined} description={open ? fmt.dateTime(open.sentAt) : undefined} size="lg">
        {open?.channel === 'email' && (
          <div className="overflow-hidden rounded-lg border border-line">
            <div className="space-y-1 bg-surface-2 px-4 py-3 text-xs text-text-2">
              <p>
                <span className="inline-block w-14 text-text-3">{t('portalC.notifications.from')}</span>
                {t('app.name')} &lt;{contact.email}&gt;
              </p>
              <p>
                <span className="inline-block w-14 text-text-3">{t('portalC.notifications.to')}</span>
                {user.email}
              </p>
              <p className="text-sm font-semibold text-text">
                <span className="inline-block w-14 text-xs font-normal text-text-3">{t('portalC.notifications.subject')}</span>
                {open.subject}
              </p>
            </div>
            <div className="bg-white px-5 py-6 text-ink">
              <div className="mb-5 flex items-center gap-2 border-b border-line pb-4">
                <span className="inline-block size-8 rounded-md bg-brand" aria-hidden />
                <span className="font-display text-base font-semibold">{t('app.name')}</span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed">{open.body}</p>
              <p className="mt-6 border-t border-line pt-4 text-xs text-text-3">
                {contact.officeAddress} · {contact.phone}
              </p>
            </div>
          </div>
        )}
        {open?.channel === 'sms' && (
          <div className="mx-auto max-w-sm rounded-[2rem] border-4 border-line bg-surface-2 p-4">
            <p className="mb-3 text-center text-xs font-medium text-text-3">LAKESIDE</p>
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-surface px-3.5 py-2.5 text-sm shadow-xs">
              {open.body}
            </div>
            <p className="mt-2 text-2xs text-text-3">{fmt.time(open.sentAt)}</p>
          </div>
        )}
        {open?.channel === 'in_app' && (
          <Card tone="muted">
            <h3 className="font-display text-base font-semibold">{open.subject}</h3>
            <p className="mt-2 whitespace-pre-line text-sm text-text-2">{open.body}</p>
          </Card>
        )}
        {open && (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-text-3">{t('portalC.notifications.template')}</dt>
              <dd className="mt-0.5 font-mono">{open.templateKey}</dd>
            </div>
            <div>
              <dt className="text-text-3">{t('portalC.notifications.delivery')}</dt>
              <dd className="mt-0.5">
                <Badge tone={statusTone(open.status)} size="sm">{t(`status.${open.status}`)}</Badge>
              </dd>
            </div>
          </dl>
        )}
      </Drawer>
    </>
  );
}
