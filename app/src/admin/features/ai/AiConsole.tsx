// AI console: prompt cards for the admin assistant, investor / property pickers
// that prefill the chat, monthly report draft action and a local draft history.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Bot, Copy, FileText, History, MessageSquare, Sparkles, Trash2, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Select, useToast } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { useAI, type UiMessage } from '@/ai';
import { reports as reportsApi, selectAdminKpis, usePlatform, useProperties } from '@/data';
import { InfoBanner, PageGate, Section, Stat, UserPicker, currentMonthValue, displayName, monthRange, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

const DRAFTS_KEY = 'lp.adminB.ai.drafts.v1';

interface Draft {
  id: string;
  title: string;
  prompt: string;
  at: string;
}

function loadDrafts(): Draft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    return raw ? (JSON.parse(raw) as Draft[]) : [];
  } catch {
    return [];
  }
}

function saveDrafts(d: Draft[]) {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(d.slice(0, 30)));
  } catch {
    /* ignore */
  }
}

/** Recent assistant replies from the admin chat history kept by the AI layer. */
function loadRecentAnswers(): UiMessage[] {
  const out: UiMessage[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('lp.ai.chat.v1.') || !k.endsWith('.admin')) continue;
      const parsed = JSON.parse(localStorage.getItem(k) ?? '{}') as { ui?: UiMessage[] };
      for (const m of parsed.ui ?? []) if (m.role === 'assistant' && m.text?.trim()) out.push(m);
    }
  } catch {
    /* ignore */
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
}

export function AiConsole() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ai = useAI();
  const toast = useToast();
  const s = usePlatform();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const [userId, setUserId] = useState<string | undefined>();
  const [propertyId, setPropertyId] = useState(props[0]?.id ?? '');
  const [month, setMonth] = useState(currentMonthValue(-1));
  const [drafts, setDrafts] = useState<Draft[]>(() => loadDrafts());
  const [answers, setAnswers] = useState<UiMessage[]>(() => loadRecentAnswers());
  const kpis = useMemo(() => selectAdminKpis(s), [s]);

  useEffect(() => {
    const refresh = () => setAnswers(loadRecentAnswers());
    window.addEventListener('storage', refresh);
    const id = window.setInterval(refresh, 4000);
    return () => {
      window.removeEventListener('storage', refresh);
      window.clearInterval(id);
    };
  }, []);

  const ask = useCallback(
    (title: string, prompt: string) => {
      const next = [{ id: `${Date.now()}`, title, prompt, at: new Date().toISOString() }, ...drafts.filter((d) => d.prompt !== prompt)];
      setDrafts(next);
      saveDrafts(next);
      ai.openChat(prompt);
    },
    [ai, drafts],
  );

  const bn = lang === 'bn';
  const cards: { key: string; icon: React.ReactNode; title: string; hint: string; prompt: string }[] = [
    { key: 'kpis', icon: <BarChart3 />, title: t('adminB.ai.cards.kpis'), hint: t('adminB.ai.cards.kpisHint'), prompt: bn ? 'আজকের প্ল্যাটফর্ম KPI সংক্ষেপে দিন: AUM, সাপ্তাহিক পরিবর্তন, কিউ (KYC, পেমেন্ট, সেল-ব্যাক) এবং সবচেয়ে জরুরি তিনটি সতর্কতা। কোন কিউ আগে দেখা উচিত?' : 'Summarise today\'s platform KPIs: AUM with week change, the review queues (KYC, payments, sell-backs) and the three most urgent alerts. Which queue should the team clear first and why?' },
    { key: 'funnel', icon: <Users />, title: t('adminB.ai.cards.funnel'), hint: t('adminB.ai.cards.funnelHint'), prompt: bn ? 'লিড ফানেল বিশ্লেষণ করুন: স্টেজ অনুযায়ী সংখ্যা, সোর্স অনুযায়ী কনভার্সন, কোথায় ড্রপ-অফ বেশি এবং তিনটি পরামর্শ দিন। একটি চার্ট দিন।' : 'Analyse the lead funnel: counts by stage, conversion by source, where the biggest drop-off is and three concrete follow-up actions for the support team. Include a chart of leads by stage.' },
    { key: 'payments', icon: <FileText />, title: t('adminB.ai.cards.payments'), hint: t('adminB.ai.cards.paymentsHint'), prompt: bn ? 'যাচাইয়ের অপেক্ষায় থাকা পেমেন্টগুলো পর্যালোচনা করুন: কোনগুলো ২৪ ঘণ্টার SLA ছাড়িয়েছে, কোনগুলোতে মেকার-চেকার প্রয়োজন, এবং ফিন্যান্স টিমের জন্য অগ্রাধিকার তালিকা দিন।' : 'Review the payment verification queue: which payments have breached the 24-hour SLA, which need a second checker above the maker-checker threshold, and give finance a prioritised list.' },
    { key: 'kyc', icon: <Sparkles />, title: t('adminB.ai.cards.kyc'), hint: t('adminB.ai.cards.kycHint'), prompt: bn ? 'KYC কিউ দেখুন এবং বলুন কোন আবেদনগুলো সবচেয়ে বেশি সময় অপেক্ষা করছে, কোনগুলো PEP বা উচ্চ ঝুঁকি স্কোরের, এবং কমপ্লায়েন্সের জন্য একটি কাজের ক্রম প্রস্তাব করুন।' : 'Look at the KYC review queue: which submissions have waited longest, which are PEP or high risk-score cases, and propose a working order for compliance today.' },
  ];

  const summariseInvestor = () => {
    if (!userId) return;
    const u = s.users[userId];
    const name = displayName(u, lang);
    ask(t('adminB.ai.investorDraft', { name }), bn ? `বিনিয়োগকারী ${name} (${userId}) সম্পর্কে সংক্ষেপ দিন: পোর্টফোলিও মূল্য, বিনিয়োগ, অপ্রকাশিত লাভ, মেয়াদপূর্তি, সাম্প্রতিক অর্ডার, KYC অবস্থা এবং রেফারেল। কোনো ঝুঁকি বা ফলো-আপ দরকার কি?` : `Summarise investor ${name} (${userId}): portfolio value, invested capital, unrealised appreciation, upcoming maturities, recent orders and payments, KYC status and referrals. Flag anything that needs a follow-up from the team.`);
  };
  const analyseProperty = () => {
    const p = s.properties[propertyId];
    if (!p) return;
    ask(t('adminB.ai.propertyDraft', { name: propertyLabel(p, lang) }), bn ? `${p.name} (${p.id}) এর আর্থিক বিশ্লেষণ করুন: ১৮০ দিনের মূল্য ইতিহাস, সাবস্ক্রিপশন, ক্রয়-বিক্রয় প্রবাহ, নির্মাণ অগ্রগতি এবং ঝুঁকি। মূল্য ও অগ্রগতির চার্ট দিন।` : `Run a financial analysis of ${p.name} (${p.id}): 180-day price history, subscription level, buy and sell-back flows, construction progress against the weighted milestones, and risks. Reply with a chart of the price history and a short table of the key figures.`);
  };
  const monthlyDraft = () => {
    const { from, to } = monthRange(month);
    const res = run(reportsApi.generateReport({ kind: 'admin_monthly', actorId, periodFrom: from, periodTo: to, format: 'pdf', deliver: false }), { title: t('adminB.reports.generated') });
    if (!res) return;
    const table = res.data.rows.map((r) => res.data.columns.map((c) => `${c}: ${String(r[c])}`).join(', ')).join('\n');
    ask(t('adminB.ai.monthlyDraft', { month }), bn
      ? `${month} মাসের ব্যবস্থাপনা প্রতিবেদনের খসড়া লিখুন (রিপোর্ট ${res.report.id})। সারসংক্ষেপ: ${res.data.summary}\n\nসম্পত্তি অনুযায়ী তথ্য:\n${table}\n\nকাঠামো: নির্বাহী সারাংশ, মূল সংখ্যা, সম্পত্তি অনুযায়ী মন্তব্য, ঝুঁকি, পরবর্তী মাসের অগ্রাধিকার। মূল্য টাকায় উল্লেখ করুন।`
      : `Draft the monthly management report for ${month} (report ${res.report.id}). Summary: ${res.data.summary}\n\nPer-property figures:\n${table}\n\nStructure: executive summary, headline numbers, per-property commentary, risks and compliance notes, priorities for next month. Quote money in BDT and cite the period.`);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('common.copied'));
    } catch {
      toast.error(t('common.errorTitle'));
    }
  };

  return (
    <PageGate permission={['reports.generate', 'audit.read', 'properties.manage']} title={t('admin.ai')}>
      <PageHeader
        title={t('admin.ai')}
        subtitle={t('adminB.ai.subtitle')}
        meta={<Badge tone="accent" size="sm" icon={<Bot />}>{t('ai.contextAdmin')}</Badge>}
        actions={<Button icon={<MessageSquare />} onClick={() => ai.openChat()}>{t('adminB.ai.openChat')}</Button>}
      />
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('adminB.ai.kpi.aum')} value={fmt.money(kpis.aum, { short: true })} hint={fmt.pct(kpis.aumChangeWeekPct, 1, true)} />
        <Stat label={t('adminB.ai.kpi.pendingKyc')} value={fmt.num(kpis.pendingKyc)} />
        <Stat label={t('adminB.ai.kpi.pendingPayments')} value={fmt.num(kpis.pendingPayments)} hint={fmt.money(kpis.pendingPaymentsAmount, { short: true })} />
        <Stat label={t('adminB.ai.kpi.openLeads')} value={fmt.num(kpis.openLeads)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <Section title={t('adminB.ai.prompts')} subtitle={t('adminB.ai.promptsHint')} icon={<Sparkles className="size-4" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((c) => (
                <Card key={c.key} interactive padding="md" onClick={() => ask(c.title, c.prompt)} className="flex flex-col gap-2" role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && ask(c.title, c.prompt)}>
                  <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand-soft text-brand [&>svg]:size-4">{c.icon}</span>
                  <p className="text-sm font-semibold text-text">{c.title}</p>
                  <p className="text-xs text-text-3">{c.hint}</p>
                </Card>
              ))}
            </div>
          </Section>
          <div className="grid gap-6 md:grid-cols-2">
            <Section title={t('adminB.ai.investorTitle')} subtitle={t('adminB.ai.investorHint')} icon={<Users className="size-4" />}>
              <UserPicker value={userId} onChange={(id) => setUserId(id)} />
              <Button variant="secondary" disabled={!userId} onClick={summariseInvestor}>{t('adminB.ai.summarise')}</Button>
              <p className="text-2xs text-text-3">{t('adminB.ai.privacyNote')}</p>
            </Section>
            <Section title={t('adminB.ai.propertyTitle')} subtitle={t('adminB.ai.propertyHint')} icon={<BarChart3 className="size-4" />}>
              <Select value={propertyId} onChange={setPropertyId} options={props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} aria-label={t('adminB.ai.propertyTitle')} />
              <Button variant="secondary" disabled={!propertyId} onClick={analyseProperty}>{t('adminB.ai.analyse')}</Button>
            </Section>
          </div>
          <Section title={t('adminB.ai.monthlyTitle')} subtitle={t('adminB.ai.monthlyHint')} icon={<FileText className="size-4" />}>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-text">{t('reports.period')}</span>
                <input type="month" value={month} max={currentMonthValue()} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-md border border-line bg-surface px-3 text-sm" />
              </label>
              <Button icon={<FileText />} disabled={!can('reports.generate')} onClick={monthlyDraft}>{t('adminB.ai.generateMonthly')}</Button>
            </div>
            {!can('reports.generate') && <InfoBanner tone="warn">{t('adminB.ai.needsReports')}</InfoBanner>}
          </Section>
        </div>
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Section title={t('adminB.ai.recentAnswers')} subtitle={t('adminB.ai.recentAnswersHint')} icon={<Bot className="size-4" />} padding="sm">
            {answers.length === 0 && <p className="px-2 py-3 text-xs text-text-3">{t('adminB.ai.noAnswers')}</p>}
            <ul className="flex max-h-80 flex-col divide-y divide-line overflow-auto">
              {answers.map((m) => (
                <li key={m.id} className="flex flex-col gap-1 px-2 py-2">
                  <p className="line-clamp-4 whitespace-pre-wrap text-xs text-text-2">{m.text}</p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xs text-text-3">{fmt.relative(m.createdAt)}</span>
                    <Button size="xs" variant="ghost" icon={<Copy />} className="ml-auto" onClick={() => void copy(m.text)}>{t('common.copy')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
          <Section title={t('adminB.ai.drafts')} subtitle={t('adminB.ai.draftsHint')} icon={<History className="size-4" />} padding="sm" actions={drafts.length > 0 && <Button size="xs" variant="ghost" icon={<Trash2 />} onClick={() => { setDrafts([]); saveDrafts([]); }}>{t('common.clear')}</Button>}>
            {drafts.length === 0 && <p className="px-2 py-3 text-xs text-text-3">{t('adminB.ai.noDrafts')}</p>}
            <ul className="flex max-h-80 flex-col divide-y divide-line overflow-auto">
              {drafts.map((d) => (
                <li key={d.id} className="flex items-center gap-2 px-2 py-2">
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => ai.openChat(d.prompt)}>
                    <p className="truncate text-sm text-text">{d.title}</p>
                    <p className="text-2xs text-text-3">{fmt.relative(d.at)}</p>
                  </button>
                  <Button size="xs" variant="ghost" iconOnly icon={<Copy />} aria-label={t('common.copy')} onClick={() => void copy(d.prompt)} />
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </PageGate>
  );
}
