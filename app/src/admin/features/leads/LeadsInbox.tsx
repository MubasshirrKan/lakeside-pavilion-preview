// Leads CRM inbox: table / kanban, source + UTM, due follow-ups, funnel, manual create.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarClock, DownloadCloud, Kanban, List, Plus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Input, KpiTile, Modal, Select, Tabs, Textarea, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { format, leads as leadsApi, useLeadFunnel, usePlatform, useProperties, type Lead, type LeadSource, type LeadStage } from '@/data';
import { BarList, InfoBanner, NoteModal, PageGate, QueueTable, Section, displayName, useActor, useFmt, useRunAction, useStaffList, propertyLabel } from '../sharedB';
import { useToast } from '@/components/ui/Toast';
import { importLandingLeads } from '@/lib/leadImport';

export const LEAD_SOURCES: LeadSource[] = ['listing', 'chatbot', 'voice', 'landing_form', 'brochure', 'callback', 'whatsapp', 'manual'];
export const LEAD_STAGES: LeadStage[] = ['new', 'contacted', 'qualified', 'registered', 'invested', 'lost'];

const SOURCE_TONE: Record<LeadSource, 'brand' | 'accent' | 'info' | 'success' | 'warn' | 'neutral' | 'gold'> = { listing: 'brand', chatbot: 'info', voice: 'accent', landing_form: 'success', brochure: 'gold', callback: 'warn', whatsapp: 'success', manual: 'neutral' };
const STAGE_TONE: Record<LeadStage, 'brand' | 'accent' | 'info' | 'success' | 'warn' | 'neutral' | 'danger'> = { new: 'info', contacted: 'brand', qualified: 'accent', registered: 'warn', invested: 'success', lost: 'danger' };

export function SourceBadge({ source, size = 'sm' }: { source: LeadSource; size?: 'sm' | 'md' }) {
  const { t } = useT();
  return (
    <Badge tone={SOURCE_TONE[source]} size={size}>
      {t(`adminB.leads.sources.${source}`)}
    </Badge>
  );
}

export function StageBadge({ stage, size = 'sm' }: { stage: LeadStage; size?: 'sm' | 'md' }) {
  const { t } = useT();
  return (
    <Badge tone={STAGE_TONE[stage]} size={size} dot>
      {t(`status.${stage}`)}
    </Badge>
  );
}

export function nextFollowUp(l: Lead): string | undefined {
  return l.followUps[l.followUps.length - 1]?.nextAt;
}

/** Stage change with the "lost needs a note" rule handled through a modal. */
export function useStageChange() {
  const { t } = useT();
  const { actorId } = useActor();
  const run = useRunAction();
  const [lost, setLost] = useState<string | null>(null);
  const change = (leadId: string, stage: LeadStage) => {
    if (stage === 'lost') {
      setLost(leadId);
      return;
    }
    run(leadsApi.updateLeadStage(actorId, leadId, stage), { title: t('adminB.leads.stageUpdated', { stage: t(`status.${stage}`) }) });
  };
  const modal = (
    <NoteModal open={lost !== null} onClose={() => setLost(null)} danger title={t('adminB.leads.markLost')} description={t('adminB.leads.markLostHint')} confirmLabel={t('adminB.leads.markLost')} onConfirm={(note) => {
      if (lost) run(leadsApi.updateLeadStage(actorId, lost, 'lost', note), { title: t('adminB.leads.stageUpdated', { stage: t('status.lost') }) });
      setLost(null);
    }} />
  );
  return { change, modal };
}

export function LeadsInbox() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const navigate = useNavigate();
  const s = usePlatform();
  const staff = useStaffList();
  const funnel = useLeadFunnel();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('leads.manage');
  const { change, modal } = useStageChange();
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<'' | LeadStage>('');
  const [source, setSource] = useState<'' | LeadSource>('');
  const [assignee, setAssignee] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const toast = useToast();
  const [importing, setImporting] = useState(false);

  // Landing-site leads come through the API server: import on open and every 60 s while this page is mounted.
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      const r = await importLandingLeads();
      if (!cancelled && r.ok && r.imported > 0) toast.success(t('adminB.leads.imported', { n: fmt.num(r.imported) }));
    };
    void tick();
    const id = window.setInterval(() => void tick(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const importNow = async () => {
    setImporting(true);
    const r = await importLandingLeads();
    setImporting(false);
    if (!r.ok) toast.error(t('adminB.leads.importFailed'), r.error);
    else if (r.imported > 0) toast.success(t('adminB.leads.imported', { n: fmt.num(r.imported) }));
    else toast.info(t('adminB.leads.importNone'));
  };

  const all = useMemo(() => Object.values(s.leads).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [s.leads]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((l) => (!stage || l.stage === stage) && (!source || l.source === source) && (!assignee || (assignee === 'none' ? !l.assigneeId : l.assigneeId === assignee)) && (!needle || l.name.toLowerCase().includes(needle) || l.phone.includes(needle) || (l.email ?? '').toLowerCase().includes(needle) || (l.utm?.campaign ?? '').toLowerCase().includes(needle)));
  }, [all, q, stage, source, assignee]);
  const due = useMemo(() => leadsApi.dueFollowUps(s.leads).sort((a, b) => (nextFollowUp(a) ?? '').localeCompare(nextFollowUp(b) ?? '')), [s.leads]);

  const columns: Column<Lead>[] = [
    {
      key: 'name',
      header: t('adminB.leads.col.lead'),
      sortable: true,
      sortValue: (l) => l.name,
      cell: (l) => (
        <div className="flex items-center gap-2">
          <Avatar name={l.name} size="xs" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-text">{l.name}</span>
            <span className="text-2xs text-text-3">{format.maskPhone(l.phone)}{l.email ? ` · ${l.email}` : ''}</span>
          </div>
        </div>
      ),
    },
    { key: 'source', header: t('adminB.leads.col.source'), cell: (l) => <SourceBadge source={l.source} /> },
    { key: 'interest', header: t('adminB.leads.col.interest'), hideBelow: 'lg', cell: (l) => <span className="text-xs">{t(`adminB.leads.interest.${l.interest}`)}{l.propertyId ? ` · ${propertyLabel(s.properties[l.propertyId], lang)}` : ''}{l.budgetBand ? ` · ${l.budgetBand}` : ''}</span> },
    { key: 'utm', header: 'UTM', hideBelow: 'lg', cell: (l) => (l.utm ? <span className="font-mono text-2xs text-text-2">{[l.utm.source, l.utm.medium, l.utm.campaign].filter(Boolean).join(' / ')}{l.utm.ref ? ` · ref ${l.utm.ref}` : ''}</span> : <span className="text-2xs text-text-3">direct</span>) },
    { key: 'stage', header: t('adminB.leads.col.stage'), cell: (l) => <StageBadge stage={l.stage} /> },
    { key: 'assignee', header: t('adminB.leads.col.assignee'), hideBelow: 'md', cell: (l) => (l.assigneeId ? <span className="text-xs">{displayName(s.staff[l.assigneeId], lang)}</span> : <span className="text-xs text-text-3">{t('adminB.leads.unassigned')}</span>) },
    { key: 'next', header: t('adminB.leads.col.nextFollowUp'), hideBelow: 'sm', sortable: true, sortValue: (l) => nextFollowUp(l) ?? '', cell: (l) => { const n = nextFollowUp(l); return n ? <span className={`text-xs ${new Date(n).getTime() < Date.now() && l.stage !== 'invested' && l.stage !== 'lost' ? 'text-danger' : ''}`}>{fmt.date(n)}</span> : <span className="text-xs text-text-3">—</span>; } },
    { key: 'created', header: t('adminB.leads.col.created'), hideBelow: 'md', sortable: true, sortValue: (l) => l.createdAt, cell: (l) => <span className="text-xs" title={fmt.dateTime(l.createdAt)}>{fmt.relative(l.createdAt)}</span> },
  ];

  const funnelItems = LEAD_STAGES.map((st) => ({ key: st, label: t(`status.${st}`), value: funnel.byStage[st], tone: STAGE_TONE[st] === 'danger' ? ('danger' as const) : STAGE_TONE[st] === 'success' ? ('success' as const) : ('brand' as const) }));
  const sourceItems = LEAD_SOURCES.map((src) => ({ key: src, label: t(`adminB.leads.sources.${src}`), value: funnel.bySource[src], tone: 'accent' as const })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  const utmItems = Object.entries(funnel.byUtmSource).map(([k, v]) => ({ key: k, label: k, value: v, tone: 'info' as const })).sort((a, b) => b.value - a.value).slice(0, 8);

  return (
    <PageGate permission="leads.manage" title={t('admin.leads')}>
      <PageHeader
        title={t('admin.leads')}
        subtitle={t('adminB.leads.subtitle')}
        actions={
          <>
            <Tabs<'table' | 'kanban'> variant="segmented" size="sm" value={view} onChange={setView} items={[{ value: 'table', label: t('adminB.leads.table'), icon: <List /> }, { value: 'kanban', label: t('adminB.leads.kanban'), icon: <Kanban /> }]} />
            <Button variant="secondary" icon={<DownloadCloud />} loading={importing} onClick={() => void importNow()} title={t('adminB.leads.importHint')}>{t('adminB.leads.importNow')}</Button>
            <Button icon={<Plus />} disabled={!manage} onClick={() => setCreateOpen(true)}>{t('adminB.leads.create')}</Button>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t('adminB.leads.kpi.total')} value={fmt.num(funnel.total)} icon={<Users />} size="sm" />
        <KpiTile label={t('adminB.leads.kpi.new')} value={fmt.num(funnel.byStage.new)} size="sm" />
        <KpiTile label={t('adminB.leads.kpi.conversion')} value={fmt.pct(funnel.conversionPct, 1)} size="sm" hint={t('adminB.leads.kpi.conversionHint')} />
        <KpiTile label={t('adminB.leads.kpi.due')} value={fmt.num(due.length)} size="sm" icon={<CalendarClock />} />
      </div>
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {view === 'table' ? (
            <QueueTable<Lead>
              title={t('adminB.leads.inbox')}
              rows={rows}
              columns={columns}
              rowKey={(l) => l.id}
              search={{ value: q, onChange: setQ, placeholder: t('adminB.leads.search') }}
              filters={
                <>
                  <Select size="sm" aria-label={t('adminB.leads.col.stage')} value={stage} onChange={(v) => setStage(v as '' | LeadStage)} options={[{ value: '', label: t('adminB.leads.allStages') }, ...LEAD_STAGES.map((v) => ({ value: v, label: t(`status.${v}`) }))]} />
                  <Select size="sm" aria-label={t('adminB.leads.col.source')} value={source} onChange={(v) => setSource(v as '' | LeadSource)} options={[{ value: '', label: t('adminB.leads.allSources') }, ...LEAD_SOURCES.map((v) => ({ value: v, label: t(`adminB.leads.sources.${v}`) }))]} />
                  <Select size="sm" aria-label={t('adminB.leads.col.assignee')} value={assignee} onChange={setAssignee} options={[{ value: '', label: t('adminB.leads.anyAssignee') }, { value: 'none', label: t('adminB.leads.unassigned') }, ...staff.map((u) => ({ value: u.id, label: displayName(u, lang) }))]} />
                </>
              }
              onRowClick={(l) => navigate(`/admin/leads/${l.id}`)}
              pageSize={15}
              emptyTitle={t('adminB.leads.empty')}
            />
          ) : (
            <KanbanBoard leads={rows} manage={manage} onStage={change} />
          )}
        </div>
        <div className="flex flex-col gap-4 xl:sticky xl:top-20 xl:self-start">
          <Section title={t('adminB.leads.dueTitle', { n: fmt.num(due.length) })} subtitle={t('adminB.leads.dueHint')} icon={<CalendarClock className="size-4" />} padding="sm">
            <ul className="flex max-h-72 flex-col divide-y divide-line overflow-auto">
              {due.length === 0 && <li className="px-2 py-3 text-xs text-text-3">{t('adminB.leads.noneDue')}</li>}
              {due.slice(0, 12).map((l) => (
                <li key={l.id}>
                  <button type="button" className="flex w-full items-center gap-2 px-2 py-2 text-left hover:bg-surface-2" onClick={() => navigate(`/admin/leads/${l.id}`)}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-text">{l.name}</p>
                      <p className="truncate text-2xs text-text-3">{l.followUps[l.followUps.length - 1]?.note}</p>
                    </div>
                    <Badge tone="danger" size="sm">{fmt.relative(nextFollowUp(l)!)}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Section title={t('adminB.leads.funnel')} subtitle={t('adminB.leads.funnelHint')}>
            <BarList items={funnelItems} showPct total={funnel.total} />
          </Section>
          <Section title={t('adminB.leads.bySource')}>
            <BarList items={sourceItems} showPct total={funnel.total} />
          </Section>
          <Section title={t('adminB.leads.byUtm')}>
            <BarList items={utmItems} />
          </Section>
        </div>
      </div>
      {modal}
      <CreateLeadModal open={createOpen} onClose={() => setCreateOpen(false)} onCreate={(input) => {
        const res = run(leadsApi.createLead({ ...input, source: 'manual' }), { title: t('adminB.leads.created') });
        if (res) {
          setCreateOpen(false);
          if (actorId) leadsApi.assignLead(actorId, res.id, actorId);
          navigate(`/admin/leads/${res.id}`);
        }
      }} />
    </PageGate>
  );
}

function KanbanBoard({ leads, manage, onStage }: { leads: Lead[]; manage: boolean; onStage: (id: string, stage: LeadStage) => void }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const navigate = useNavigate();
  const [dragId, setDragId] = useState<string | null>(null);
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto pb-2">
      {LEAD_STAGES.map((st) => {
        const col = leads.filter((l) => l.stage === st);
        return (
          <section
            key={st}
            className="flex w-64 shrink-0 flex-col gap-2 rounded-lg border border-line bg-surface-2/60 p-2"
            onDragOver={(e) => { if (manage && dragId) e.preventDefault(); }}
            onDrop={(e) => { e.preventDefault(); if (manage && dragId) onStage(dragId, st); setDragId(null); }}
          >
            <header className="flex items-center justify-between px-1">
              <StageBadge stage={st} size="md" />
              <span className="tabular text-xs text-text-3">{fmt.num(col.length)}</span>
            </header>
            {col.length === 0 && <p className="px-1 py-4 text-center text-2xs text-text-3">{t('adminB.leads.emptyColumn')}</p>}
            {col.map((l) => {
              const i = LEAD_STAGES.indexOf(l.stage);
              return (
                <article key={l.id} draggable={manage} onDragStart={() => setDragId(l.id)} onDragEnd={() => setDragId(null)} className={`flex flex-col gap-1.5 rounded-md border border-line bg-surface p-2 shadow-xs ${manage ? 'cursor-grab active:cursor-grabbing' : ''}`}>
                  <button type="button" className="text-left" onClick={() => navigate(`/admin/leads/${l.id}`)}>
                    <p className="truncate text-sm font-medium text-text">{l.name}</p>
                    <p className="text-2xs text-text-3">{t(`adminB.leads.interest.${l.interest}`)}{l.propertyId ? ` · ${propertyLabel(s.properties[l.propertyId], lang)}` : ''}</p>
                  </button>
                  <div className="flex flex-wrap items-center gap-1">
                    <SourceBadge source={l.source} />
                    {l.assigneeId && <span className="text-2xs text-text-3">{displayName(s.staff[l.assigneeId], lang)}</span>}
                  </div>
                  {manage && (
                    <div className="flex items-center justify-between">
                      <Button size="xs" variant="ghost" iconOnly icon={<ArrowLeft />} aria-label={t('adminB.leads.prevStage')} disabled={i <= 0} onClick={() => onStage(l.id, LEAD_STAGES[i - 1])} />
                      <span className="text-2xs text-text-3">{fmt.relative(l.createdAt)}</span>
                      <Button size="xs" variant="ghost" iconOnly icon={<ArrowRight />} aria-label={t('adminB.leads.nextStage')} disabled={i >= LEAD_STAGES.length - 1} onClick={() => onStage(l.id, LEAD_STAGES[i + 1])} />
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function CreateLeadModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (input: Omit<leadsApi.CreateLeadInput, 'source'>) => void }) {
  const { t, lang } = useT();
  const props = useProperties();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [interest, setInterest] = useState<Lead['interest']>('shares');
  const [budgetBand, setBudgetBand] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [message, setMessage] = useState('');
  const [utmSource, setUtmSource] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const valid = name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 10;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('adminB.leads.create')}
      description={t('adminB.leads.createHint')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!valid} onClick={() => onCreate({ name: name.trim(), phone: phone.trim(), email: email.trim() || undefined, interest, budgetBand: budgetBand.trim() || undefined, propertyId: propertyId || undefined, message: message.trim() || undefined, utm: utmSource || utmCampaign ? { source: utmSource || undefined, campaign: utmCampaign || undefined } : undefined })}>{t('common.create')}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t('adminB.leads.fields.name')} value={name} onChange={(e) => setName(e.target.value)} required />
        <Input label={t('adminB.leads.fields.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="+8801XXXXXXXXX" />
        <Input label={t('adminB.leads.fields.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} optionalText={t('common.optional')} />
        <Select label={t('adminB.leads.col.interest')} value={interest} onChange={(v) => setInterest(v as Lead['interest'])} options={(['shares', 'whole_unit', 'both'] as const).map((v) => ({ value: v, label: t(`adminB.leads.interest.${v}`) }))} />
        <Input label={t('adminB.leads.fields.budget')} value={budgetBand} onChange={(e) => setBudgetBand(e.target.value)} optionalText={t('common.optional')} placeholder="৳5–10 lakh" />
        <Select label={t('adminB.leads.fields.property')} value={propertyId} onChange={setPropertyId} placeholder={t('common.none')} options={props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />
        <Input label="UTM source" value={utmSource} onChange={(e) => setUtmSource(e.target.value)} optionalText={t('common.optional')} placeholder="facebook" />
        <Input label="UTM campaign" value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} optionalText={t('common.optional')} />
        <div className="sm:col-span-2">
          <Textarea label={t('adminB.leads.fields.message')} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} optionalText={t('common.optional')} />
        </div>
      </div>
    </Modal>
  );
}
