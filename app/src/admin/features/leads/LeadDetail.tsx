// Lead detail: profile + UTM, stage pipeline, assignment, follow-ups, transcript.

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bot, CalendarPlus, Mic, Phone, UserCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, EmptyState, Input, Select, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { format, leads as leadsApi, usePlatform, type Lead, type LeadStage } from '@/data';
import { AuditTrail, InfoBanner, PageGate, Row, DetailList, Section, displayName, fromDateInput, useActor, useFmt, useRunAction, useStaffList, propertyLabel } from '../sharedB';
import { LEAD_STAGES, SourceBadge, StageBadge, useStageChange } from './LeadsInbox';

export function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const staff = useStaffList();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('leads.manage');
  const { change, modal } = useStageChange();
  const lead: Lead | undefined = id ? s.leads[id] : undefined;
  const [note, setNote] = useState('');
  const [nextAt, setNextAt] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{ name: string; email: string; budgetBand: string; preferredTime: string; propertyId: string }>({ name: '', email: '', budgetBand: '', preferredTime: '', propertyId: '' });
  const timeline = useMemo(() => (lead ? [...lead.followUps].reverse() : []), [lead]);

  if (!lead) {
    return (
      <PageGate permission="leads.manage" title={t('admin.leads')}>
        <PageHeader title={t('admin.leads')} breadcrumbs={[{ label: t('admin.leads'), to: '/admin/leads' }, { label: id ?? '' }]} />
        <EmptyState title={t('adminB.leads.notFound')} action={<Link to="/admin/leads"><Button variant="secondary">{t('common.back')}</Button></Link>} />
      </PageGate>
    );
  }

  const stageIndex = LEAD_STAGES.indexOf(lead.stage);
  const registered = Object.values(s.users).find((u) => u.phone === lead.phone);

  return (
    <PageGate permission="leads.manage" title={t('admin.leads')}>
      <PageHeader
        title={lead.name}
        breadcrumbs={[{ label: t('admin.leads'), to: '/admin/leads' }, { label: lead.name }]}
        meta={<span className="flex gap-1"><StageBadge stage={lead.stage} size="md" /><SourceBadge source={lead.source} size="md" /></span>}
        subtitle={`${lead.phone}${lead.email ? ` · ${lead.email}` : ''} · ${t('adminB.leads.createdOn', { date: fmt.dateTime(lead.createdAt) })}`}
        actions={
          <>
            <a href={`tel:${lead.phone}`} className="hover:no-underline"><Button size="sm" variant="secondary" icon={<Phone />}>{t('adminB.leads.call')}</Button></a>
            <a href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="hover:no-underline"><Button size="sm" variant="secondary">WhatsApp</Button></a>
          </>
        }
      />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}

      <Section title={t('adminB.leads.pipeline')} className="mb-6" padding="sm">
        <ol className="flex flex-wrap gap-1">
          {LEAD_STAGES.map((st, i) => {
            const active = st === lead.stage;
            const past = i < stageIndex && lead.stage !== 'lost';
            return (
              <li key={st} className="flex-1 min-w-[7rem]">
                <button
                  type="button"
                  disabled={!manage || active}
                  onClick={() => change(lead.id, st)}
                  className={`w-full rounded-md border px-2 py-2 text-left text-xs transition-colors ${active ? 'border-brand bg-brand-soft text-brand' : past ? 'border-success/40 bg-success-soft/40 text-text-2' : 'border-line bg-surface text-text-2 hover:bg-surface-2'} disabled:cursor-default`}
                >
                  <span className="block tabular text-2xs text-text-3">{fmt.num(i + 1)}</span>
                  <span className="block font-medium">{t(`status.${st}`)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Section title={t('adminB.leads.followUps')} icon={<CalendarPlus className="size-4" />}>
            {manage && (
              <div className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_180px_auto]">
                <Textarea rows={2} label={t('adminB.shared.note')} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('adminB.leads.followUpPlaceholder')} />
                <Input type="date" label={t('adminB.leads.nextDate')} value={nextAt} onChange={(e) => setNextAt(e.target.value)} optionalText={t('common.optional')} />
                <div className="flex items-end">
                  <Button disabled={!note.trim()} onClick={() => {
                    const res = run(leadsApi.addFollowUp(actorId, lead.id, note, fromDateInput(nextAt)), { title: t('adminB.leads.followUpAdded') });
                    if (res) { setNote(''); setNextAt(''); }
                  }}>
                    {t('common.add')}
                  </Button>
                </div>
              </div>
            )}
            <ol className="relative flex flex-col gap-4 border-l border-line pl-4">
              {timeline.length === 0 && <li className="text-xs text-text-3">{t('adminB.leads.noFollowUps')}</li>}
              {timeline.map((f, i) => {
                const by = s.staff[f.by] ?? s.users[f.by];
                return (
                  <li key={`${f.at}-${i}`} className="relative">
                    <span className="absolute -left-[1.3rem] top-1.5 size-2.5 rounded-full bg-brand" aria-hidden />
                    <p className="text-xs text-text-3">
                      <span className="font-medium text-text">{f.by === 'system' ? t('adminB.leads.system') : displayName(by, lang)}</span> · {fmt.dateTime(f.at)}
                    </p>
                    <p className="text-sm text-text-2">{f.note}</p>
                    {f.nextAt && <Badge tone={new Date(f.nextAt).getTime() < Date.now() ? 'danger' : 'info'} size="sm" className="mt-1">{t('adminB.leads.nextOn', { date: fmt.date(f.nextAt) })}</Badge>}
                  </li>
                );
              })}
            </ol>
          </Section>
          <Section title={t('adminB.leads.transcript')} subtitle={lead.source === 'voice' ? t('adminB.leads.voiceTranscript') : lead.source === 'chatbot' ? t('adminB.leads.chatTranscript') : t('adminB.leads.messageLog')} icon={lead.source === 'voice' ? <Mic className="size-4" /> : <Bot className="size-4" />}>
            {lead.transcript ? <TranscriptViewer text={lead.transcript} /> : <p className="text-sm text-text-3">{t('adminB.leads.noTranscript')}</p>}
          </Section>
          <AuditTrail targetType="lead" targetId={lead.id} initial={6} compact />
        </div>
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Section title={t('adminB.leads.profile')} actions={manage && <Button size="xs" variant="ghost" onClick={() => { setDraft({ name: lead.name, email: lead.email ?? '', budgetBand: lead.budgetBand ?? '', preferredTime: lead.preferredTime ?? '', propertyId: lead.propertyId ?? '' }); setEditing((x) => !x); }}>{editing ? t('common.cancel') : t('common.edit')}</Button>}>
            {editing ? (
              <div className="flex flex-col gap-3">
                <Input size="sm" label={t('adminB.leads.fields.name')} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                <Input size="sm" label={t('adminB.leads.fields.email')} value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
                <Input size="sm" label={t('adminB.leads.fields.budget')} value={draft.budgetBand} onChange={(e) => setDraft({ ...draft, budgetBand: e.target.value })} />
                <Input size="sm" label={t('adminB.leads.fields.preferredTime')} value={draft.preferredTime} onChange={(e) => setDraft({ ...draft, preferredTime: e.target.value })} />
                <Select size="sm" label={t('adminB.leads.fields.property')} value={draft.propertyId} onChange={(v) => setDraft({ ...draft, propertyId: v })} placeholder={t('common.none')} options={Object.values(s.properties).map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />
                <Button size="sm" onClick={() => {
                  const res = run(leadsApi.updateLead(actorId, lead.id, { name: draft.name.trim() || lead.name, email: draft.email.trim() || undefined, budgetBand: draft.budgetBand.trim() || undefined, preferredTime: draft.preferredTime.trim() || undefined, propertyId: draft.propertyId || undefined }), { title: t('adminB.leads.updated') });
                  if (res) setEditing(false);
                }}>
                  {t('common.save')}
                </Button>
              </div>
            ) : (
              <DetailList>
                <Row label={t('adminB.leads.col.interest')} value={t(`adminB.leads.interest.${lead.interest}`)} />
                <Row label={t('adminB.leads.fields.property')} value={lead.propertyId ? propertyLabel(s.properties[lead.propertyId], lang) : '—'} />
                <Row label={t('adminB.leads.fields.budget')} value={lead.budgetBand ?? '—'} />
                <Row label={t('adminB.leads.fields.preferredTime')} value={lead.preferredTime ?? '—'} />
                <Row label={t('adminB.leads.fields.phone')} value={format.maskPhone(lead.phone)} mono />
                <Row label={t('adminB.leads.fields.email')} value={lead.email ?? '—'} />
              </DetailList>
            )}
            {registered && (
              <InfoBanner tone="success" title={t('adminB.leads.registeredTitle')}>
                <span className="flex items-center gap-2"><Avatar name={registered.name} src={registered.avatarUrl} size="xs" />{displayName(registered, lang)} · {t(`status.${registered.kyc.status}`)}</span>
              </InfoBanner>
            )}
          </Section>
          <Section title="UTM" subtitle={t('adminB.leads.utmHint')}>
            <DetailList>
              <Row label="source" value={lead.utm?.source ?? 'direct'} mono />
              <Row label="medium" value={lead.utm?.medium ?? '—'} mono />
              <Row label="campaign" value={lead.utm?.campaign ?? '—'} mono />
              <Row label="ref" value={lead.utm?.ref ?? '—'} mono />
            </DetailList>
          </Section>
          <Section title={t('adminB.leads.col.assignee')} icon={<UserCheck className="size-4" />}>
            <Select value={lead.assigneeId ?? ''} disabled={!manage} placeholder={t('adminB.leads.unassigned')} onChange={(v) => run(leadsApi.assignLead(actorId, lead.id, v || undefined), { title: t('adminB.leads.assigned') })} options={staff.map((u) => ({ value: u.id, label: `${displayName(u, lang)} · ${t(`admin.roles.${u.adminRole ?? 'support'}`)}` }))} />
            {manage && lead.assigneeId !== actorId && <Button size="sm" variant="secondary" onClick={() => run(leadsApi.assignLead(actorId, lead.id, actorId), { title: t('adminB.leads.assigned') })}>{t('adminB.leads.assignMe')}</Button>}
          </Section>
          <Section title={t('adminB.leads.col.stage')}>
            <Select value={lead.stage} disabled={!manage} onChange={(v) => change(lead.id, v as LeadStage)} options={LEAD_STAGES.map((st) => ({ value: st, label: t(`status.${st}`) }))} />
          </Section>
        </div>
      </div>
      {modal}
    </PageGate>
  );
}

function TranscriptViewer({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="max-h-96 overflow-auto rounded-lg border border-line bg-surface-2/50 p-3 font-mono text-xs leading-relaxed">
      {lines.map((line, i) => {
        const m = /^([A-Za-z ]{2,20}):\s(.*)$/.exec(line);
        if (!m) return <p key={i} className={line.startsWith('[') ? 'italic text-text-3' : 'text-text-2'}>{line || ' '}</p>;
        const speaker = m[1];
        const isAgent = /assistant|agent|lakeside|staff/i.test(speaker);
        return (
          <p key={i} className="mb-1">
            <span className={`mr-2 rounded-xs px-1 py-0.5 text-2xs font-semibold ${isAgent ? 'bg-brand-soft text-brand' : 'bg-accent-soft text-accent'}`}>{speaker}</span>
            <span className="text-text">{m[2]}</span>
          </p>
        );
      })}
    </div>
  );
}
