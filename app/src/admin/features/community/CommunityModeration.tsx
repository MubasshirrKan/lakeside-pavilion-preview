// Community moderation: posts with hide/unhide and delete, reported placeholder,
// channel filter, polls create/close.

import { useMemo, useState } from 'react';
import { BarChart3, Eye, EyeOff, Flag, MessageSquare, Plus, Trash2, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, EmptyState, Input, Modal, ProgressBar, Select, Tabs, Textarea, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { community, selectFeed, usePlatform, useProperties, type Poll, type Post } from '@/data';
import { AuditTrail, InfoBanner, NoteModal, PageGate, QueueTable, Section, displayName, fromLocalInput, toLocalInput, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

type Tab = 'posts' | 'reported' | 'polls';

export function CommunityModeration() {
  const { t } = useT();
  const s = usePlatform();
  const [tab, setTab] = useState<Tab>('posts');
  const hidden = useMemo(() => Object.values(s.posts).filter((p) => p.hidden).length, [s.posts]);
  const openPolls = useMemo(() => Object.values(s.polls).filter((p) => new Date(p.closesAt).getTime() > Date.now()).length, [s.polls]);
  return (
    <PageGate permission="community.moderate" title={t('admin.community')}>
      <PageHeader title={t('admin.community')} subtitle={t('adminB.community.subtitle')}>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'posts', label: t('adminB.community.tabs.posts'), count: hidden ? `${hidden} ${t('community.hidden').toLowerCase()}` : undefined },
            { value: 'reported', label: t('adminB.community.tabs.reported') },
            { value: 'polls', label: t('adminB.community.tabs.polls'), count: openPolls },
          ]}
        />
      </PageHeader>
      {tab === 'posts' && <PostsTable />}
      {tab === 'reported' && <ReportedPlaceholder />}
      {tab === 'polls' && <PollsPanel />}
    </PageGate>
  );
}

function PostsTable() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const moderate = can('community.moderate');
  const [q, setQ] = useState('');
  const [channel, setChannel] = useState<'all' | string>('all');
  const [visibility, setVisibility] = useState<'' | 'visible' | 'hidden'>('');
  const [hideTarget, setHideTarget] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return selectFeed(s, channel, true).filter((p) => (!visibility || (visibility === 'hidden') === p.hidden) && (!needle || p.text.toLowerCase().includes(needle) || (s.users[p.authorId]?.name ?? '').toLowerCase().includes(needle)));
  }, [s, channel, visibility, q]);

  const columns: Column<Post>[] = [
    {
      key: 'author',
      header: t('adminB.community.col.author'),
      cell: (p) => {
        const u = s.users[p.authorId] ?? s.staff[p.authorId];
        return (
          <div className="flex items-center gap-2">
            <Avatar name={u?.name ?? p.authorId} src={u?.avatarUrl} size="xs" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm">{displayName(u, lang)}</span>
              <span className="text-2xs text-text-3" title={fmt.dateTime(p.createdAt)}>{fmt.relative(p.createdAt)}</span>
            </div>
          </div>
        );
      },
    },
    { key: 'text', header: t('adminB.community.col.text'), cell: (p) => <p className={`line-clamp-2 max-w-md text-sm ${p.hidden ? 'text-text-3 line-through' : 'text-text'}`}>{p.text}</p> },
    { key: 'channel', header: t('adminB.community.col.channel'), hideBelow: 'md', cell: (p) => <Badge tone="neutral" size="sm">{p.channel === 'general' ? t('community.general') : propertyLabel(s.properties[p.channel], lang)}</Badge> },
    { key: 'engagement', header: t('adminB.community.col.engagement'), hideBelow: 'lg', align: 'right', cell: (p) => <span className="tabular text-xs text-text-2">{t('adminB.community.likesReplies', { likes: fmt.num(p.likes), replies: fmt.num(p.replies.length) })}</span> },
    { key: 'hidden', header: t('adminB.community.col.visibility'), cell: (p) => (p.hidden ? <Badge tone="danger" size="sm" icon={<EyeOff />}>{t('community.hidden')}</Badge> : <Badge tone="success" size="sm" variant="outline" icon={<Eye />}>{t('adminB.community.visible')}</Badge>) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (p) => (
        <div className="flex justify-end gap-1">
          {p.hidden ? (
            <Button size="xs" variant="ghost" icon={<Eye />} disabled={!moderate} onClick={() => run(community.setPostHidden(actorId, p.id, false), { title: t('adminB.community.unhidden') })}>{t('adminB.community.unhide')}</Button>
          ) : (
            <Button size="xs" variant="ghost" icon={<EyeOff />} disabled={!moderate} onClick={() => setHideTarget(p.id)}>{t('adminB.community.hide')}</Button>
          )}
          <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} className="text-danger" aria-label={t('common.delete')} disabled={!moderate} onClick={() => setDeleteTarget(p.id)} />
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {!moderate && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
      <QueueTable<Post>
        title={t('adminB.community.posts')}
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminB.community.search') }}
        filters={
          <>
            <Select size="sm" aria-label={t('adminB.community.col.channel')} value={channel} onChange={setChannel} options={[{ value: 'all', label: t('adminB.community.allChannels') }, { value: 'general', label: t('community.general') }, ...props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))]} />
            <Select size="sm" aria-label={t('adminB.community.col.visibility')} value={visibility} onChange={(v) => setVisibility(v as '' | 'visible' | 'hidden')} options={[{ value: '', label: t('common.all') }, { value: 'visible', label: t('adminB.community.visible') }, { value: 'hidden', label: t('community.hidden') }]} />
          </>
        }
        rowClassName={(p) => (p.hidden ? 'opacity-70' : undefined)}
        emptyTitle={t('adminB.community.noPosts')}
      />
      <AuditTrail actionPrefix={['post.', 'poll.']} initial={6} compact />
      <NoteModal open={hideTarget !== null} onClose={() => setHideTarget(null)} danger title={t('adminB.community.hideTitle')} description={t('adminB.community.hideHint')} confirmLabel={t('adminB.community.hide')} onConfirm={(note) => {
        if (hideTarget) run(community.setPostHidden(actorId, hideTarget, true, note), { title: t('adminB.community.hiddenDone') });
        setHideTarget(null);
      }} />
      <NoteModal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} danger title={t('adminB.community.deleteTitle')} description={t('adminB.community.deleteHint')} confirmLabel={t('common.delete')} onConfirm={(note) => {
        if (deleteTarget) run(community.deletePost(actorId, deleteTarget, note), { title: t('adminB.community.deleted') });
        setDeleteTarget(null);
      }} />
    </div>
  );
}

function ReportedPlaceholder() {
  const { t } = useT();
  const s = usePlatform();
  const auto = useMemo(() => Object.values(s.posts).filter((p) => p.hidden).length, [s.posts]);
  return (
    <div className="flex flex-col gap-4">
      <EmptyState icon={<Flag />} title={t('adminB.community.reportedTitle')} description={t('adminB.community.reportedHint')} />
      <InfoBanner tone="info" title={t('adminB.community.autoHiddenTitle')}>{t('adminB.community.autoHiddenHint', { n: auto })}</InfoBanner>
    </div>
  );
}

function PollsPanel() {
  const { t } = useT();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const moderate = can('community.moderate');
  const [createOpen, setCreateOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState('');
  const [closesAt, setClosesAt] = useState(toLocalInput(new Date(Date.now() + 7 * 86_400_000).toISOString()));
  const polls = useMemo(() => Object.values(s.polls).sort((a, b) => b.closesAt.localeCompare(a.closesAt)), [s.polls]);

  const create = () => {
    const opts = options.split('\n').map((o) => o.trim()).filter(Boolean);
    const res = run(community.createPoll(actorId, question, opts, fromLocalInput(closesAt) ?? new Date().toISOString()), { title: t('adminB.community.pollCreated') });
    if (res) {
      setCreateOpen(false);
      setQuestion('');
      setOptions('');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-2">{t('adminB.community.pollsHint')}</p>
        <Button icon={<Plus />} disabled={!moderate} onClick={() => setCreateOpen(true)}>{t('adminB.community.createPoll')}</Button>
      </div>
      {polls.length === 0 && <EmptyState icon={<BarChart3 />} title={t('adminB.community.noPolls')} />}
      <div className="grid gap-4 md:grid-cols-2">
        {polls.map((poll) => <PollCard key={poll.id} poll={poll} moderate={moderate} />)}
      </div>
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('adminB.community.createPoll')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button disabled={!question.trim() || options.split('\n').filter((o) => o.trim()).length < 2} onClick={create}>{t('common.create')}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input label={t('adminB.community.pollQuestion')} value={question} onChange={(e) => setQuestion(e.target.value)} required />
          <Textarea label={t('adminB.community.pollOptions')} hint={t('adminB.community.pollOptionsHint')} rows={4} value={options} onChange={(e) => setOptions(e.target.value)} required />
          <Input type="datetime-local" label={t('adminB.community.pollCloses')} value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}

function PollCard({ poll, moderate }: { poll: Poll; moderate: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const { actorId } = useActor();
  const run = useRunAction();
  const total = poll.options.reduce((a, o) => a + o.votes, 0);
  const open = new Date(poll.closesAt).getTime() > Date.now();
  return (
    <Section
      title={poll.question}
      icon={<MessageSquare className="size-4" />}
      subtitle={open ? t('adminB.community.pollOpenUntil', { date: fmt.dateTime(poll.closesAt) }) : t('adminB.community.pollClosedOn', { date: fmt.dateTime(poll.closesAt) })}
      actions={open ? <Button size="xs" variant="secondary" icon={<XCircle />} disabled={!moderate} onClick={() => run(community.closePoll(actorId, poll.id), { title: t('adminB.community.pollClosed') })}>{t('adminB.community.closePoll')}</Button> : <Badge tone="neutral" size="sm">{t('status.closed')}</Badge>}
    >
      <ul className="flex flex-col gap-2">
        {poll.options.map((o) => (
          <li key={o.id}>
            <ProgressBar value={total ? (o.votes / total) * 100 : 0} label={o.text} showValue size="sm" tone={open ? 'brand' : 'success'} />
            <span className="text-2xs text-text-3">{t('adminB.community.votes', { n: fmt.num(o.votes) })}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-text-3">{t('adminB.community.pollTotal', { n: fmt.num(poll.votedUserIds.length) })}</p>
    </Section>
  );
}
