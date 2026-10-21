// Notifications: templates (editor + test render), broadcast composer, delivery log.

import { useMemo, useState } from 'react';
import { Bell, Mail, MessageSquareText, Plus, Send, Smartphone } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Checkbox, Drawer, Input, Select, Tabs, Textarea, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { format, notifications as notificationsApi, renderTemplate, usePlatform, useProperties, type NotificationChannel, type NotificationLog, type NotificationTemplate, type User } from '@/data';
import { AuditTrail, InfoBanner, PageGate, QueueTable, Section, Stat, StatusChip, UserPicker, displayName, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

type Tab = 'templates' | 'broadcast' | 'log';
const CHANNELS: NotificationChannel[] = ['in_app', 'email', 'sms'];
const PLACEHOLDERS = ['name', 'amount', 'orderId', 'method', 'property', 'shares', 'maturesAt', 'reportName', 'period', 'date', 'level', 'note', 'referralCode', 'invitee', 'title', 'body'];
const SMS_LIMIT = 160;

function channelIcon(ch: NotificationChannel) {
  return ch === 'email' ? <Mail /> : ch === 'sms' ? <Smartphone /> : <Bell />;
}

export function NotificationsCenter() {
  const { t } = useT();
  const s = usePlatform();
  const [tab, setTab] = useState<Tab>('templates');
  return (
    <PageGate permission="notifications.manage" title={t('admin.notifications')}>
      <PageHeader title={t('admin.notifications')} subtitle={t('adminB.notifications.subtitle')}>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'templates', label: t('notifications.templates'), count: Object.keys(s.templates).length },
            { value: 'broadcast', label: t('notifications.broadcast') },
            { value: 'log', label: t('notifications.log'), count: s.notifications.length },
          ]}
        />
      </PageHeader>
      {tab === 'templates' && <TemplatesTab />}
      {tab === 'broadcast' && <BroadcastTab />}
      {tab === 'log' && <LogTab />}
    </PageGate>
  );
}

// ---------- templates ----------

function sampleVars(u: User | undefined, lang: 'en' | 'bn') {
  return {
    name: u ? displayName(u, lang) : 'Rahim Uddin',
    amount: format.money(125000, 'BDT', lang),
    orderId: 'ord-2026-0142',
    method: 'bKash',
    property: 'Tower A Suites',
    shares: lang === 'bn' ? '১০' : '10',
    maturesAt: format.date(new Date(Date.now() + 365 * 86_400_000).toISOString(), lang),
    reportName: lang === 'bn' ? 'পোর্টফোলিও স্টেটমেন্ট' : 'portfolio statement',
    period: `${format.date(new Date(Date.now() - 90 * 86_400_000).toISOString(), lang)} – ${format.date(new Date().toISOString(), lang)}`,
    date: format.date(new Date().toISOString(), lang),
    level: '2',
    note: lang === 'bn' ? 'ঠিকানার প্রমাণ পুনরায় আপলোড করুন।' : 'Please re-upload the address proof.',
    referralCode: u?.referralCode ?? 'RAHIM2026',
    invitee: 'N. Akter',
    title: lang === 'bn' ? 'রক্ষণাবেক্ষণ নোটিশ' : 'Maintenance notice',
    body: lang === 'bn' ? 'শুক্রবার সকাল ১০টায় লিফট রক্ষণাবেক্ষণ।' : 'Lift maintenance on Friday at 10:00.',
  };
}

function TemplatesTab() {
  const { t } = useT();
  const s = usePlatform();
  const { can } = useActor();
  const manage = can('notifications.manage');
  const [q, setQ] = useState('');
  const [channel, setChannel] = useState<'' | NotificationChannel>('');
  const [editing, setEditing] = useState<Partial<NotificationTemplate> | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(s.templates).filter((tpl) => (!channel || tpl.channel === channel) && (!needle || tpl.key.includes(needle) || (tpl.subject ?? '').toLowerCase().includes(needle) || tpl.body.toLowerCase().includes(needle))).sort((a, b) => a.key.localeCompare(b.key) || a.channel.localeCompare(b.channel));
  }, [s.templates, q, channel]);

  const columns: Column<NotificationTemplate>[] = [
    { key: 'key', header: t('adminB.notifications.col.key'), sortable: true, sortValue: (x) => x.key, cell: (x) => <span className="font-mono text-xs text-text">{x.key}</span> },
    { key: 'channel', header: t('adminB.notifications.col.channel'), cell: (x) => <Badge tone="neutral" size="sm" icon={channelIcon(x.channel)}>{t(`adminB.notifications.channels.${x.channel}`)}</Badge> },
    { key: 'subject', header: t('adminB.notifications.col.subject'), hideBelow: 'md', cell: (x) => <span className="text-sm">{x.subject ?? <span className="text-text-3">—</span>}</span> },
    { key: 'body', header: t('adminB.notifications.col.body'), hideBelow: 'sm', cell: (x) => <p className="line-clamp-2 max-w-md text-xs text-text-2">{x.body}</p> },
    { key: 'bn', header: 'BN', hideBelow: 'lg', align: 'center', cell: (x) => (x.bodyBn ? <Badge tone="success" size="sm" variant="outline">✓</Badge> : <Badge tone="warn" size="sm" variant="outline">—</Badge>) },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <QueueTable<NotificationTemplate>
        title={t('notifications.templates')}
        rows={rows}
        columns={columns}
        rowKey={(x) => x.id}
        search={{ value: q, onChange: setQ }}
        filters={<Select size="sm" aria-label={t('adminB.notifications.col.channel')} value={channel} onChange={(v) => setChannel(v as '' | NotificationChannel)} options={[{ value: '', label: t('common.all') }, ...CHANNELS.map((c) => ({ value: c, label: t(`adminB.notifications.channels.${c}`) }))]} />}
        toolbarActions={<Button size="sm" icon={<Plus />} disabled={!manage} onClick={() => setEditing({ key: '', channel: 'email', body: '' })}>{t('adminB.notifications.newTemplate')}</Button>}
        onRowClick={(x) => setEditing(x)}
        pageSize={12}
      />
      <Section title={t('adminB.notifications.placeholders')} subtitle={t('adminB.notifications.placeholdersHint')} className="lg:sticky lg:top-20 lg:self-start">
        <div className="flex flex-wrap gap-1">
          {PLACEHOLDERS.map((p) => (
            <code key={p} className="rounded-xs bg-surface-2 px-1.5 py-0.5 font-mono text-2xs text-text">{`{{${p}}}`}</code>
          ))}
        </div>
        <InfoBanner tone="warn" title={t('adminB.notifications.smsRuleTitle')}>{t('adminB.notifications.smsRule')}</InfoBanner>
      </Section>
      {editing && <TemplateDrawer tpl={editing} onClose={() => setEditing(null)} manage={manage} />}
    </div>
  );
}

function TemplateDrawer({ tpl, onClose, manage }: { tpl: Partial<NotificationTemplate>; onClose: () => void; manage: boolean }) {
  const { t, lang } = useT();
  const s = usePlatform();
  const { actorId } = useActor();
  const run = useRunAction();
  const [key, setKey] = useState(tpl.key ?? '');
  const [channel, setChannel] = useState<NotificationChannel>(tpl.channel ?? 'email');
  const [subject, setSubject] = useState(tpl.subject ?? '');
  const [body, setBody] = useState(tpl.body ?? '');
  const [bodyBn, setBodyBn] = useState(tpl.bodyBn ?? '');
  const [sampleId, setSampleId] = useState<string | undefined>('u-rahim');
  const [previewLang, setPreviewLang] = useState<'en' | 'bn'>(lang);
  const sample = sampleId ? s.users[sampleId] : undefined;
  const vars = sampleVars(sample, previewLang);
  const renderedBody = renderTemplate(previewLang === 'bn' && bodyBn ? bodyBn : body, vars);
  const smsTooLong = channel === 'sms' && renderedBody.length > SMS_LIMIT;
  const isNew = !tpl.id;
  return (
    <Drawer
      open
      onClose={onClose}
      size="lg"
      title={isNew ? t('adminB.notifications.newTemplate') : t('adminB.notifications.editTemplate')}
      description={tpl.id}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!manage || !key.trim() || !body.trim()} onClick={() => {
            const res = run(notificationsApi.upsertTemplate(actorId, { id: tpl.id, key: key.trim(), channel, subject: subject.trim() || undefined, body, bodyBn: bodyBn.trim() || undefined }), { title: t('adminB.notifications.templateSaved') });
            if (res) onClose();
          }}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t('adminB.notifications.col.key')} value={key} onChange={(e) => setKey(e.target.value.replace(/[^a-z0-9_]/gi, '_').toLowerCase())} disabled={!isNew || !manage} hint={isNew ? t('adminB.notifications.keyHint') : undefined} />
        <Select label={t('adminB.notifications.col.channel')} value={channel} onChange={(v) => setChannel(v as NotificationChannel)} disabled={!isNew || !manage} options={CHANNELS.map((c) => ({ value: c, label: t(`adminB.notifications.channels.${c}`) }))} />
        {channel !== 'sms' && (
          <div className="sm:col-span-2">
            <Input label={t('adminB.notifications.col.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!manage} />
          </div>
        )}
        <div className="sm:col-span-2">
          <Textarea label={t('adminB.notifications.bodyEn')} rows={5} value={body} onChange={(e) => setBody(e.target.value)} disabled={!manage} showCount maxLength={channel === 'sms' ? 320 : 2000} />
        </div>
        <div className="sm:col-span-2">
          <Textarea label={t('adminB.notifications.bodyBn')} rows={5} value={bodyBn} onChange={(e) => setBodyBn(e.target.value)} disabled={!manage} optionalText={t('common.optional')} showCount maxLength={channel === 'sms' ? 320 : 2000} />
        </div>
      </div>
      <Section title={t('adminB.notifications.testRender')} subtitle={t('adminB.notifications.testRenderHint')} padding="sm">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <UserPicker value={sampleId} onChange={(id) => setSampleId(id)} label={t('adminB.notifications.sampleUser')} size="sm" />
          <Select size="sm" label={t('common.language')} value={previewLang} onChange={(v) => setPreviewLang(v as 'en' | 'bn')} options={[{ value: 'en', label: t('common.english') }, { value: 'bn', label: t('common.bangla') }]} />
        </div>
        <div className={`rounded-lg border p-3 ${channel === 'sms' ? 'max-w-sm bg-surface-2' : 'bg-surface'} border-line`}>
          {subject && channel !== 'sms' && <p className="mb-1 text-sm font-semibold text-text">{renderTemplate(subject, vars)}</p>}
          <p className="whitespace-pre-wrap text-sm text-text-2">{renderedBody || t('adminB.notifications.emptyBody')}</p>
          {channel === 'sms' && <p className={`mt-2 tabular text-2xs ${smsTooLong ? 'text-danger' : 'text-text-3'}`}>{t('adminB.notifications.smsLength', { n: renderedBody.length, max: SMS_LIMIT })}</p>}
        </div>
        {smsTooLong && <InfoBanner tone="danger">{t('adminB.notifications.smsTooLong')}</InfoBanner>}
      </Section>
    </Drawer>
  );
}

// ---------- broadcast ----------

type AudienceKind = 'all' | 'property' | 'owners' | 'nrb';

function BroadcastTab() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('notifications.manage');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AudienceKind>('all');
  const [propertyId, setPropertyId] = useState(props[0]?.id ?? '');
  const [channels, setChannels] = useState<Record<NotificationChannel, boolean>>({ in_app: true, email: true, sms: false });

  const recipients = useMemo(() => {
    const users = Object.values(s.users);
    switch (audience) {
      case 'all': return users.filter((u) => u.registrationStatus === 'approved').length;
      case 'owners': return users.filter((u) => u.role === 'owner').length;
      case 'nrb': return users.filter((u) => u.isNrb && u.registrationStatus === 'approved').length;
      case 'property': return new Set(Object.values(s.lots).filter((l) => l.propertyId === propertyId && l.status !== 'sold').map((l) => l.userId)).size;
    }
  }, [s.users, s.lots, audience, propertyId]);

  const smsBody = `Lakeside Pavilion: ${title.trim()}. ${t('adminB.notifications.smsPointer')}`;
  const smsNeedsShort = body.length > SMS_LIMIT;
  const effectiveSms = smsNeedsShort ? smsBody : body;
  const selected = CHANNELS.filter((c) => channels[c]);
  const valid = title.trim() && body.trim() && selected.length > 0 && (audience !== 'property' || !!propertyId);

  const send = () => {
    if (!valid) return;
    const aud = audience === 'property' ? { kind: 'property' as const, propertyId } : { kind: audience };
    const nonSms = selected.filter((c) => c !== 'sms');
    let recipientsTotal = 0;
    let logs = 0;
    if (nonSms.length) {
      const r = run(notificationsApi.broadcast(actorId, { title: title.trim(), body: body.trim(), channels: nonSms, audience: aud }));
      if (!r) return;
      recipientsTotal = r.recipients;
      logs += r.logs;
    }
    if (channels.sms) {
      const r = run(notificationsApi.broadcast(actorId, { title: title.trim(), body: effectiveSms.slice(0, SMS_LIMIT), channels: ['sms'], audience: aud }));
      if (!r) return;
      recipientsTotal = Math.max(recipientsTotal, r.recipients);
      logs += r.logs;
    }
    run({ ok: true, data: null }, { title: t('adminB.notifications.broadcastSent'), description: t('adminB.notifications.broadcastSentHint', { recipients: fmt.num(recipientsTotal), logs: fmt.num(logs) }) });
    setTitle('');
    setBody('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Section title={t('adminB.notifications.composer')} icon={<MessageSquareText className="size-4" />}>
        {!manage && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
        <Input label={t('adminB.notifications.broadcastTitle')} value={title} onChange={(e) => setTitle(e.target.value)} disabled={!manage} required maxLength={120} />
        <Textarea label={t('adminB.notifications.broadcastBody')} rows={6} value={body} onChange={(e) => setBody(e.target.value)} disabled={!manage} required showCount maxLength={2000} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('adminB.notifications.audience')} value={audience} onChange={(v) => setAudience(v as AudienceKind)} disabled={!manage} options={(['all', 'property', 'owners', 'nrb'] as const).map((a) => ({ value: a, label: t(`adminB.notifications.audiences.${a}`) }))} />
          {audience === 'property' && <Select label={t('adminB.notifications.property')} value={propertyId} onChange={setPropertyId} disabled={!manage} options={props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-text">{t('adminB.notifications.channelsLabel')}</p>
          <div className="flex flex-wrap gap-4">
            {CHANNELS.map((c) => (
              <Checkbox key={c} label={t(`adminB.notifications.channels.${c}`)} checked={channels[c]} disabled={!manage} onChange={(e) => setChannels((x) => ({ ...x, [c]: e.target.checked }))} />
            ))}
          </div>
        </div>
        {channels.sms && (
          <InfoBanner tone={smsNeedsShort ? 'warn' : 'info'} title={t('adminB.notifications.smsPreviewTitle')}>
            <p className="whitespace-pre-wrap">{effectiveSms.slice(0, SMS_LIMIT)}</p>
            <p className="mt-1 tabular">{t('adminB.notifications.smsLength', { n: Math.min(SMS_LIMIT, effectiveSms.length), max: SMS_LIMIT })}{smsNeedsShort ? ` · ${t('adminB.notifications.smsShortened')}` : ''}</p>
          </InfoBanner>
        )}
        <Button icon={<Send />} disabled={!manage || !valid} onClick={send}>
          {t('adminB.notifications.sendBroadcast', { n: fmt.num(recipients) })}
        </Button>
      </Section>
      <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Section title={t('adminB.notifications.summary')}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('adminB.notifications.recipients')} value={fmt.num(recipients)} />
            <Stat label={t('adminB.notifications.channelsLabel')} value={fmt.num(selected.length)} />
          </div>
          <p className="text-xs text-text-3">{t('adminB.notifications.prefsNote')}</p>
        </Section>
        <AuditTrail actionPrefix={['notification.', 'template.']} initial={6} compact />
      </div>
    </div>
  );
}

// ---------- log ----------

function LogTab() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const [q, setQ] = useState('');
  const [channel, setChannel] = useState<'' | NotificationChannel>('');
  const [status, setStatus] = useState<'' | NotificationLog['status']>('');
  const [tplKey, setTplKey] = useState('');
  const keys = useMemo(() => Array.from(new Set(s.notifications.map((n) => n.templateKey))).sort(), [s.notifications]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.notifications.filter((n) => (!channel || n.channel === channel) && (!status || n.status === status) && (!tplKey || n.templateKey === tplKey) && (!needle || (s.users[n.userId]?.name ?? s.staff[n.userId]?.name ?? '').toLowerCase().includes(needle) || (n.subject ?? '').toLowerCase().includes(needle) || n.body.toLowerCase().includes(needle)));
  }, [s.notifications, s.users, s.staff, q, channel, status, tplKey]);
  const stats = useMemo(() => ({ sent: s.notifications.filter((n) => n.status === 'sent').length, failed: s.notifications.filter((n) => n.status === 'failed').length, sms: s.notifications.filter((n) => n.channel === 'sms').length, email: s.notifications.filter((n) => n.channel === 'email').length }), [s.notifications]);

  const columns: Column<NotificationLog>[] = [
    { key: 'sentAt', header: t('adminB.notifications.col.sentAt'), sortable: true, sortValue: (n) => n.sentAt, cell: (n) => <span className="text-xs" title={fmt.dateTime(n.sentAt)}>{fmt.relative(n.sentAt)}</span> },
    { key: 'user', header: t('adminB.notifications.col.recipient'), cell: (n) => <span className="text-sm">{displayName(s.users[n.userId] ?? s.staff[n.userId], lang)}</span> },
    { key: 'channel', header: t('adminB.notifications.col.channel'), cell: (n) => <Badge tone="neutral" size="sm" icon={channelIcon(n.channel)}>{t(`adminB.notifications.channels.${n.channel}`)}</Badge> },
    { key: 'key', header: t('adminB.notifications.col.key'), hideBelow: 'lg', cell: (n) => <span className="font-mono text-2xs">{n.templateKey}</span> },
    { key: 'body', header: t('adminB.notifications.col.body'), hideBelow: 'sm', cell: (n) => <div className="max-w-md"><p className="truncate text-sm text-text">{n.subject}</p><p className="line-clamp-1 text-xs text-text-2">{n.body}</p></div> },
    { key: 'status', header: t('adminB.notifications.col.status'), cell: (n) => <StatusChip status={n.status} size="sm" /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('status.sent')} value={fmt.num(stats.sent)} />
        <Stat label={t('status.failed')} value={fmt.num(stats.failed)} />
        <Stat label={t('notifications.email')} value={fmt.num(stats.email)} />
        <Stat label={t('notifications.sms')} value={fmt.num(stats.sms)} />
      </div>
      <QueueTable<NotificationLog>
        title={t('notifications.log')}
        rows={rows}
        columns={columns}
        rowKey={(n) => n.id}
        search={{ value: q, onChange: setQ }}
        filters={
          <>
            <Select size="sm" aria-label={t('adminB.notifications.col.channel')} value={channel} onChange={(v) => setChannel(v as '' | NotificationChannel)} options={[{ value: '', label: t('common.all') }, ...CHANNELS.map((c) => ({ value: c, label: t(`adminB.notifications.channels.${c}`) }))]} />
            <Select size="sm" aria-label={t('adminB.notifications.col.status')} value={status} onChange={(v) => setStatus(v as '' | NotificationLog['status'])} options={[{ value: '', label: t('common.all') }, ...(['queued', 'sent', 'failed'] as const).map((v) => ({ value: v, label: t(`status.${v}`) }))]} />
            <Select size="sm" aria-label={t('adminB.notifications.col.key')} value={tplKey} onChange={setTplKey} options={[{ value: '', label: t('adminB.notifications.anyTemplate') }, ...keys.map((k) => ({ value: k, label: k }))]} />
          </>
        }
        pageSize={20}
      />
    </div>
  );
}
