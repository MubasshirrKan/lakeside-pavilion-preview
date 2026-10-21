// Notice board: composer (publish now / schedule), pin, edit, expiry, delete,
// filtered list with pinned first and a render preview.

import { useMemo, useState } from 'react';
import { CalendarClock, Megaphone, Pencil, Pin, PinOff, Send, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, ConfirmModal, Drawer, Input, Select, Switch, Textarea, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { community, usePlatform, useProperties, type Notice } from '@/data';
import { AuditTrail, InfoBanner, PageGate, QueueTable, Section, fromLocalInput, toLocalInput, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

const SOURCES: Notice['source'][] = ['maintenance', 'property_management', 'admin'];
type LifeState = 'live' | 'scheduled' | 'expired';

function lifeState(n: Notice, now = Date.now()): LifeState {
  if (n.scheduledFor && new Date(n.scheduledFor).getTime() > now) return 'scheduled';
  if (n.expiresAt && new Date(n.expiresAt).getTime() <= now) return 'expired';
  return 'live';
}

function NoticeCard({ n, preview }: { n: Pick<Notice, 'title' | 'titleBn' | 'body' | 'bodyBn' | 'source' | 'pinned' | 'publishedAt' | 'expiresAt' | 'propertyId'>; preview?: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  return (
    <article className={`rounded-lg border p-4 ${n.pinned ? 'border-accent/40 bg-accent-soft/40' : 'border-line bg-surface'}`}>
      <div className="flex flex-wrap items-center gap-2 text-2xs">
        <Badge tone={n.source === 'maintenance' ? 'warn' : n.source === 'admin' ? 'brand' : 'info'} size="sm">
          {t(`community.noticeFrom.${n.source}`)}
        </Badge>
        {n.pinned && (
          <Badge tone="accent" size="sm" icon={<Pin />}>
            {t('community.pinned')}
          </Badge>
        )}
        {n.propertyId && <span className="text-text-3">{propertyLabel(s.properties[n.propertyId], lang)}</span>}
        <span className="ml-auto text-text-3">{preview ? t('common.today') : fmt.date(n.publishedAt)}</span>
      </div>
      <h3 className="mt-2 text-base font-semibold text-text">{(lang === 'bn' && n.titleBn) || n.title || t('adminB.notices.untitled')}</h3>
      <p className="mt-1 whitespace-pre-wrap text-sm text-text-2">{(lang === 'bn' && n.bodyBn) || n.body || t('adminB.notices.bodyPlaceholder')}</p>
      {n.expiresAt && <p className="mt-2 text-2xs text-text-3">{t('adminB.notices.expires', { date: fmt.date(n.expiresAt) })}</p>}
    </article>
  );
}

export function NoticesManager() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const publish = can('notices.publish');

  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [body, setBody] = useState('');
  const [bodyBn, setBodyBn] = useState('');
  const [source, setSource] = useState<Notice['source']>('property_management');
  const [propertyId, setPropertyId] = useState('');
  const [pinned, setPinned] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [notifyUsers, setNotifyUsers] = useState(true);

  const [q, setQ] = useState('');
  const [filterSource, setFilterSource] = useState<'' | Notice['source']>('');
  const [filterState, setFilterState] = useState<'' | LifeState>('');
  const [filterProperty, setFilterProperty] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Notice | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(s.notices)
      .filter((n) => (!filterSource || n.source === filterSource) && (!filterState || lifeState(n) === filterState) && (!filterProperty || n.propertyId === filterProperty) && (!needle || n.title.toLowerCase().includes(needle) || (n.titleBn ?? '').includes(needle) || n.body.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt));
  }, [s.notices, q, filterSource, filterState, filterProperty]);

  const counts = useMemo(() => {
    const all = Object.values(s.notices);
    return { live: all.filter((n) => lifeState(n) === 'live').length, scheduled: all.filter((n) => lifeState(n) === 'scheduled').length, pinned: all.filter((n) => n.pinned).length };
  }, [s.notices]);

  const submit = () => {
    if (!title.trim() || !body.trim()) return;
    const res = run(
      community.publishNotice(actorId, { title: title.trim(), titleBn: titleBn.trim() || undefined, body: body.trim(), bodyBn: bodyBn.trim() || undefined, source, propertyId: propertyId || undefined, pinned, scheduledFor: schedule ? fromLocalInput(scheduledFor) : undefined, expiresAt: fromLocalInput(expiresAt), notifyUsers }),
      { title: schedule && scheduledFor ? t('adminB.notices.scheduled') : t('adminB.notices.published') },
    );
    if (res) {
      setTitle('');
      setBodyBn('');
      setTitleBn('');
      setBody('');
      setPinned(false);
      setSchedule(false);
      setScheduledFor('');
      setExpiresAt('');
    }
  };

  const columns: Column<Notice>[] = [
    {
      key: 'title',
      header: t('adminB.notices.col.title'),
      cell: (n) => (
        <div className="flex min-w-0 items-start gap-2">
          {n.pinned && <Pin className="mt-0.5 size-3.5 shrink-0 text-accent" aria-label={t('community.pinned')} />}
          <div className="min-w-0">
            <span className="block truncate font-medium text-text">{n.title}</span>
            <span className="block truncate text-2xs text-text-3">{n.titleBn ?? n.body}</span>
          </div>
        </div>
      ),
    },
    { key: 'source', header: t('adminB.notices.col.source'), hideBelow: 'md', cell: (n) => <Badge tone="neutral" size="sm">{t(`community.noticeFrom.${n.source}`)}</Badge> },
    { key: 'property', header: t('adminB.notices.col.property'), hideBelow: 'lg', cell: (n) => (n.propertyId ? propertyLabel(s.properties[n.propertyId], lang) : <span className="text-text-3">{t('adminB.notices.allMembers')}</span>) },
    {
      key: 'state',
      header: t('adminB.notices.col.state'),
      cell: (n) => {
        const st = lifeState(n);
        return (
          <Badge tone={st === 'live' ? 'success' : st === 'scheduled' ? 'info' : 'neutral'} size="sm" icon={st === 'scheduled' ? <CalendarClock /> : undefined}>
            {t(`adminB.notices.state.${st}`)}
          </Badge>
        );
      },
    },
    { key: 'published', header: t('adminB.notices.col.published'), hideBelow: 'sm', sortable: true, sortValue: (n) => n.publishedAt, cell: (n) => <span className="text-xs">{n.scheduledFor && lifeState(n) === 'scheduled' ? fmt.dateTime(n.scheduledFor) : fmt.date(n.publishedAt)}</span> },
    { key: 'expires', header: t('adminB.notices.col.expires'), hideBelow: 'lg', cell: (n) => <span className="text-xs">{n.expiresAt ? fmt.date(n.expiresAt) : '—'}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (n) => (
        <div className="flex justify-end gap-1">
          <Button size="xs" variant="ghost" iconOnly icon={n.pinned ? <PinOff /> : <Pin />} aria-label={n.pinned ? t('adminB.notices.unpin') : t('adminB.notices.pin')} disabled={!publish} onClick={() => run(community.pinNotice(actorId, n.id, !n.pinned), { title: n.pinned ? t('adminB.notices.unpinned') : t('adminB.notices.pinned') })} />
          <Button size="xs" variant="ghost" iconOnly icon={<Pencil />} aria-label={t('common.edit')} disabled={!publish} onClick={() => setEditing(n)} />
          <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} className="text-danger" aria-label={t('common.delete')} disabled={!publish} onClick={() => setDeleteId(n.id)} />
        </div>
      ),
    },
  ];

  return (
    <PageGate permission="notices.publish" title={t('admin.notices')}>
      <PageHeader title={t('admin.notices')} subtitle={t('adminB.notices.subtitle')} meta={<span className="flex gap-1"><Badge tone="success" size="sm">{t('adminB.notices.liveCount', { n: fmt.num(counts.live) })}</Badge><Badge tone="info" size="sm">{t('adminB.notices.scheduledCount', { n: fmt.num(counts.scheduled) })}</Badge></span>} />
      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Section title={t('adminB.notices.composer')} icon={<Megaphone className="size-4" />}>
            {!publish && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
            <Input label={t('adminB.notices.titleEn')} value={title} onChange={(e) => setTitle(e.target.value)} disabled={!publish} required maxLength={120} />
            <Input label={t('adminB.notices.titleBn')} value={titleBn} onChange={(e) => setTitleBn(e.target.value)} disabled={!publish} optionalText={t('common.optional')} maxLength={120} />
            <Textarea label={t('adminB.notices.body')} rows={4} value={body} onChange={(e) => setBody(e.target.value)} disabled={!publish} required showCount maxLength={1500} />
            <Textarea label={t('adminB.notices.bodyBn')} rows={3} value={bodyBn} onChange={(e) => setBodyBn(e.target.value)} disabled={!publish} optionalText={t('common.optional')} showCount maxLength={1500} hint={t('adminB.notices.bodyHint')} lang="bn" />
            <div className="grid grid-cols-2 gap-3">
              <Select label={t('adminB.notices.col.source')} value={source} onChange={(v) => setSource(v as Notice['source'])} disabled={!publish} options={SOURCES.map((v) => ({ value: v, label: t(`community.noticeFrom.${v}`) }))} />
              <Select label={t('adminB.notices.col.property')} value={propertyId} onChange={setPropertyId} disabled={!publish} placeholder={t('adminB.notices.allMembers')} options={props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />
            </div>
            <Switch checked={pinned} onChange={setPinned} disabled={!publish} label={t('adminB.notices.pinLabel')} description={t('adminB.notices.pinHint')} size="sm" />
            <Switch checked={notifyUsers} onChange={setNotifyUsers} disabled={!publish} label={t('adminB.notices.notifyLabel')} description={t('adminB.notices.notifyHint')} size="sm" />
            <Switch checked={schedule} onChange={setSchedule} disabled={!publish} label={t('adminB.notices.scheduleLabel')} description={t('adminB.notices.scheduleHint')} size="sm" />
            {schedule && <Input type="datetime-local" label={t('adminB.notices.scheduleFor')} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} disabled={!publish} min={toLocalInput(new Date().toISOString())} />}
            <Input type="datetime-local" label={t('adminB.notices.expiry')} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} disabled={!publish} optionalText={t('common.optional')} />
            <Button icon={schedule ? <CalendarClock /> : <Send />} onClick={submit} disabled={!publish || !title.trim() || !body.trim() || (schedule && !scheduledFor)}>
              {schedule ? t('adminB.notices.scheduleBtn') : t('adminB.notices.publishBtn')}
            </Button>
          </Section>
          <Section title={t('adminB.notices.preview')} subtitle={t('adminB.notices.previewHint')} padding="sm">
            <NoticeCard preview n={{ title, titleBn: titleBn || undefined, body, bodyBn: bodyBn || undefined, source, pinned, publishedAt: new Date().toISOString(), expiresAt: fromLocalInput(expiresAt), propertyId: propertyId || undefined }} />
          </Section>
        </div>
        <div className="flex flex-col gap-6">
          <QueueTable<Notice>
            title={t('adminB.notices.list')}
            rows={rows}
            columns={columns}
            rowKey={(n) => n.id}
            search={{ value: q, onChange: setQ }}
            filters={
              <>
                <Select size="sm" aria-label={t('adminB.notices.col.state')} value={filterState} onChange={(v) => setFilterState(v as '' | LifeState)} options={[{ value: '', label: t('common.all') }, ...(['live', 'scheduled', 'expired'] as const).map((v) => ({ value: v, label: t(`adminB.notices.state.${v}`) }))]} />
                <Select size="sm" aria-label={t('adminB.notices.col.source')} value={filterSource} onChange={(v) => setFilterSource(v as '' | Notice['source'])} options={[{ value: '', label: t('common.all') }, ...SOURCES.map((v) => ({ value: v, label: t(`community.noticeFrom.${v}`) }))]} />
                <Select size="sm" aria-label={t('adminB.notices.col.property')} value={filterProperty} onChange={setFilterProperty} options={[{ value: '', label: t('common.all') }, ...props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))]} />
              </>
            }
            pageSize={12}
            emptyTitle={t('adminB.notices.empty')}
          />
          <AuditTrail actionPrefix="notice." initial={6} compact />
        </div>
      </div>
      <ConfirmModal open={deleteId !== null} onClose={() => setDeleteId(null)} danger title={t('adminB.notices.deleteTitle')} description={t('adminB.notices.deleteHint')} confirmLabel={t('common.delete')} onConfirm={() => {
        if (deleteId) run(community.deleteNotice(actorId, deleteId), { title: t('adminB.notices.deleted') });
        setDeleteId(null);
      }} />
      {editing && <EditNoticeDrawer notice={editing} onClose={() => setEditing(null)} />}
    </PageGate>
  );
}

function EditNoticeDrawer({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const { t } = useT();
  const { actorId } = useActor();
  const run = useRunAction();
  const [title, setTitle] = useState(notice.title);
  const [titleBn, setTitleBn] = useState(notice.titleBn ?? '');
  const [body, setBody] = useState(notice.body);
  const [bodyBn, setBodyBn] = useState(notice.bodyBn ?? '');
  const [expiresAt, setExpiresAt] = useState(toLocalInput(notice.expiresAt));
  const [scheduledFor, setScheduledFor] = useState(toLocalInput(notice.scheduledFor));
  const [pinned, setPinned] = useState(notice.pinned);
  const isScheduled = lifeState(notice) === 'scheduled';
  return (
    <Drawer
      open
      onClose={onClose}
      title={t('adminB.notices.editTitle')}
      description={notice.id}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!title.trim() || !body.trim()} onClick={() => {
            const patch: Partial<Omit<Notice, 'id'>> = { title: title.trim(), titleBn: titleBn.trim() || undefined, body: body.trim(), bodyBn: bodyBn.trim() || undefined, expiresAt: fromLocalInput(expiresAt), pinned };
            if (isScheduled) {
              const iso = fromLocalInput(scheduledFor);
              patch.scheduledFor = iso;
              patch.publishedAt = iso ?? notice.publishedAt;
            }
            const res = run(community.updateNotice(actorId, notice.id, patch), { title: t('adminB.notices.updated') });
            if (res) onClose();
          }}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label={t('adminB.notices.titleEn')} value={title} onChange={(e) => setTitle(e.target.value)} required />
        <Input label={t('adminB.notices.titleBn')} value={titleBn} onChange={(e) => setTitleBn(e.target.value)} optionalText={t('common.optional')} />
        <Textarea label={t('adminB.notices.body')} rows={6} value={body} onChange={(e) => setBody(e.target.value)} required />
        <Textarea label={t('adminB.notices.bodyBn')} rows={4} value={bodyBn} onChange={(e) => setBodyBn(e.target.value)} optionalText={t('common.optional')} lang="bn" />
        {isScheduled && <Input type="datetime-local" label={t('adminB.notices.scheduleFor')} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />}
        <Input type="datetime-local" label={t('adminB.notices.expiry')} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} optionalText={t('common.optional')} />
        <Switch checked={pinned} onChange={setPinned} label={t('adminB.notices.pinLabel')} size="sm" />
      </div>
    </Drawer>
  );
}
