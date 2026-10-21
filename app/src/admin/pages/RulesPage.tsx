import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, RotateCcw, Scale, Send } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, ConfirmModal, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, nextBuyBackWindow, rulesAdmin, usePlatform, useReady, type ShareRules } from '@/data';
import { AuditTrail, PageLoading, RoleGate, personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { ShareRulesEditor, draftFromRules, validateDraft, type ShareRulesDraft } from '@/admin/features/rules/ShareRulesEditor';
import { VersionHistory } from '@/admin/features/rules/VersionHistory';
import { Simulator } from '@/admin/features/rules/Simulator';

type Tab = 'editor' | 'history' | 'simulate';

export default function RulesPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const current = currentShareRules(s);
  const [draft, setDraft] = useState<ShareRulesDraft>(() => draftFromRules(current));
  const [baseVersion, setBaseVersion] = useState(current.version);
  const [tab, setTab] = useState<Tab>('editor');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  // a newer version was published elsewhere: rebase the editor
  if (baseVersion !== current.version) {
    setBaseVersion(current.version);
    setDraft(draftFromRules(current));
  }

  const errors = useMemo(() => validateDraft(draft, current.version + 1), [draft, current.version]);
  const draftRules: ShareRules = useMemo(() => ({ ...current, ...draft, version: current.version + 1 }), [current, draft]);
  const dirty = JSON.stringify({ ...draft, effectiveFrom: '', note: '' }) !== JSON.stringify({ ...draftFromRules(current), effectiveFrom: '', note: '' });
  const canPublish = can('rules.publish');
  const nextWin = nextBuyBackWindow(undefined, current);

  if (!ready) return <PageLoading />;

  const publish = () => {
    if (!staffId) return;
    setBusy(true);
    const { note, ...patch } = draft;
    const data = run(rulesAdmin.publishShareRules(staffId, patch, note?.trim() || undefined), { title: t('adminA.rules.publishedToast', { version: fmt.num(current.version + 1) }), description: t('adminA.rules.publishedHint', { date: fmt.date(draft.effectiveFrom) }) });
    setBusy(false);
    setConfirm(false);
    if (data) {
      setBaseVersion(data.version);
      setDraft(draftFromRules(data));
      setTab('history');
    }
  };

  const fields = [
    { key: 'maturityMonths' as const, label: t('adminA.rules.maturityMonths'), format: (v: unknown) => fmt.num(Number(v)) },
    { key: 'minHoldDays' as const, label: t('adminA.rules.minHoldDays'), format: (v: unknown) => fmt.num(Number(v)) },
    { key: 'penaltyTiers' as const, label: t('adminA.rules.penaltyTiers'), format: (v: unknown) => (v as ShareRules['penaltyTiers']).map((x) => `${fmt.num(x.fromDay)}–${fmt.num(x.toDay)}d: ${fmt.pct(x.penaltyPct, 1)}`).join(' · ') },
    { key: 'buyBackWindows' as const, label: t('adminA.rules.windows'), format: (v: unknown) => (v as ShareRules['buyBackWindows']).map((w) => `${fmt.num(w.month)}/${fmt.num(w.days[0])}–${fmt.num(w.days[1])}`).join(' · ') },
    { key: 'coolOffHours' as const, label: t('adminA.rules.coolOffHours'), format: (v: unknown) => fmt.num(Number(v)) },
    { key: 'maxSharesPerInvestorPct' as const, label: t('adminA.rules.maxPct'), format: (v: unknown) => fmt.pct(Number(v), 1) },
  ];

  return (
    <>
      <PageHeader
        title={t('admin.rules')}
        subtitle={t('adminA.rules.subtitle')}
        meta={<Badge tone="brand" size="sm">v{fmt.num(current.version)}</Badge>}
        actions={
          <Link to="/admin/rules/affiliate">
            <Button size="sm" variant="secondary" icon={<Gift />}>{t('admin.affiliateRules')}</Button>
          </Link>
        }
      />
      <RoleGate permission="rules.publish" className="mb-4">{null}</RoleGate>

      {/* Current version card */}
      <Card padding="md" className="mb-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Scale className="size-4 text-brand" aria-hidden />
          <h2 className="text-sm font-semibold text-text">{t('adminA.rules.currentVersion', { version: fmt.num(current.version) })}</h2>
          <span className="text-xs text-text-3">{t('adminA.rules.effectiveSince', { date: fmt.date(current.effectiveFrom) })}{current.changedBy ? ` · ${personName(s, current.changedBy, lang)}` : ''}</span>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 xl:grid-cols-6">
          <div><dt className="text-xs text-text-3">{t('adminA.rules.maturityMonths')}</dt><dd className="font-semibold tabular text-text">{fmt.num(current.maturityMonths)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.minHoldDays')}</dt><dd className="font-semibold tabular text-text">{fmt.num(current.minHoldDays)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.coolOffHours')}</dt><dd className="font-semibold tabular text-text">{fmt.num(current.coolOffHours)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.maxPct')}</dt><dd className="font-semibold tabular text-text">{fmt.pct(current.maxSharesPerInvestorPct, 1)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.penaltyTiers')}</dt><dd className="text-xs text-text">{current.penaltyTiers.map((x) => `${fmt.num(x.fromDay)}–${fmt.num(x.toDay)}d ${fmt.pct(x.penaltyPct, 1)}`).join(' · ')}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.nextWindow')}</dt><dd className="text-xs text-text">{nextWin.label}</dd></div>
        </dl>
        {current.note && <p className="mt-3 text-xs text-text-2">{current.note}</p>}
      </Card>

      <Tabs<Tab> size="sm" value={tab} onChange={setTab} className="mb-4" items={[{ value: 'editor', label: t('adminA.rules.tabEditor') }, { value: 'history', label: t('adminA.rules.tabHistory'), count: fmt.num(s.shareRules.length) }, { value: 'simulate', label: t('adminA.rules.tabSimulate') }]} />

      {tab === 'editor' && (
        <div className="flex flex-col gap-4">
          <ShareRulesEditor draft={draft} onChange={setDraft} errors={errors} disabled={!canPublish} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" icon={<RotateCcw />} disabled={!dirty && !draft.note} onClick={() => setDraft(draftFromRules(current))}>{t('common.reset')}</Button>
            <Button variant="primary" icon={<Send />} disabled={!canPublish || errors.length > 0} onClick={() => setConfirm(true)}>{t('adminA.rules.publishVersion', { version: fmt.num(current.version + 1) })}</Button>
          </div>
        </div>
      )}
      {tab === 'history' && (
        <div className="flex flex-col gap-5">
          <VersionHistory<ShareRules> versions={s.shareRules} fields={fields} />
          <AuditTrail targetType="share_rules" initial={8} compact />
        </div>
      )}
      {tab === 'simulate' && <Simulator current={current} draft={draftRules} />}

      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={publish} loading={busy} title={t('adminA.rules.confirmTitle', { version: fmt.num(current.version + 1) })} description={t('adminA.rules.confirmBody', { date: fmt.date(draft.effectiveFrom, 'long') })} confirmLabel={t('adminA.rules.publish')} />
    </>
  );
}
