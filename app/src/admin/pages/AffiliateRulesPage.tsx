import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Plus, RotateCcw, Send, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Checkbox, ConfirmModal, Input, NumberField, Tabs, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { affiliateBonus, currentAffiliateRules, rulesAdmin, usePlatform, useReady, type AffiliateRules } from '@/data';
import { AuditTrail, InfoBanner, PageLoading, RoleGate, Row, DetailList, todayLocal, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { VersionHistory } from '@/admin/features/rules/VersionHistory';

type Draft = Omit<AffiliateRules, 'version'> & { note?: string };
type Tab = 'editor' | 'history';

function fromRules(r: AffiliateRules): Draft {
  return { effectiveFrom: new Date().toISOString(), inviterBonusPct: r.inviterBonusPct, inviteeBonusPct: r.inviteeBonusPct, capPerReferral: r.capPerReferral, tiers: r.tiers.map((x) => ({ ...x })), requiresKycApproved: r.requiresKycApproved, clawbackOnEarlyExitDays: r.clawbackOnEarlyExitDays, note: '' };
}

export default function AffiliateRulesPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const current = currentAffiliateRules(s);
  const [draft, setDraft] = useState<Draft>(() => fromRules(current));
  const [baseVersion, setBaseVersion] = useState(current.version);
  const [tab, setTab] = useState<Tab>('editor');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState<number | null>(250_000);
  const [sampleRefs, setSampleRefs] = useState<number | null>(0);

  if (baseVersion !== current.version) {
    setBaseVersion(current.version);
    setDraft(fromRules(current));
  }

  const draftRules: AffiliateRules = useMemo(() => {
    const { note, ...rest } = draft;
    void note;
    return { ...rest, version: current.version + 1 };
  }, [draft, current.version]);
  const errors = useMemo(() => rulesAdmin.validateAffiliateRules(draftRules), [draftRules]);
  const canPublish = can('rules.publish');
  const preview = useMemo(() => (sample ? { cur: affiliateBonus(sample, sampleRefs ?? 0, current), dr: affiliateBonus(sample, sampleRefs ?? 0, draftRules) } : null), [sample, sampleRefs, current, draftRules]);

  if (!ready) return <PageLoading />;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setTier = (i: number, patch: Partial<AffiliateRules['tiers'][number]>) => set('tiers', draft.tiers.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const publish = () => {
    if (!staffId) return;
    setBusy(true);
    const { note, ...patch } = draft;
    const data = run(rulesAdmin.publishAffiliateRules(staffId, patch, note?.trim() || undefined), { title: t('adminA.rules.affPublishedToast', { version: fmt.num(current.version + 1) }) });
    setBusy(false);
    setConfirm(false);
    if (data) {
      setBaseVersion(data.version);
      setDraft(fromRules(data));
      setTab('history');
    }
  };

  const fields = [
    { key: 'inviterBonusPct' as const, label: t('adminA.rules.inviterBonus'), format: (v: unknown) => fmt.pct(Number(v), 1) },
    { key: 'inviteeBonusPct' as const, label: t('adminA.rules.inviteeBonus'), format: (v: unknown) => fmt.pct(Number(v), 1) },
    { key: 'capPerReferral' as const, label: t('adminA.rules.cap'), format: (v: unknown) => fmt.money(Number(v)) },
    { key: 'tiers' as const, label: t('adminA.rules.tiers'), format: (v: unknown) => (v as AffiliateRules['tiers']).map((x) => `${x.name} ≥${fmt.num(x.minReferrals)} ×${fmt.num(x.bonusMultiplier, 2)}`).join(' · ') },
    { key: 'requiresKycApproved' as const, label: t('adminA.rules.requiresKyc'), format: (v: unknown) => (v ? t('common.yes') : t('common.no')) },
    { key: 'clawbackOnEarlyExitDays' as const, label: t('adminA.rules.clawback'), format: (v: unknown) => fmt.num(Number(v)) },
  ];

  return (
    <>
      <PageHeader
        title={t('admin.affiliateRules')}
        subtitle={t('adminA.rules.affSubtitle')}
        breadcrumbs={[{ label: t('admin.affiliate'), to: '/admin/affiliate' }, { label: t('admin.affiliateRules') }]}
        meta={<Badge tone="brand" size="sm">v{fmt.num(current.version)}</Badge>}
        actions={<Link to="/admin/affiliate"><Button size="sm" variant="secondary" icon={<Gift />}>{t('admin.affiliate')}</Button></Link>}
      />
      <RoleGate permission="rules.publish" className="mb-4">{null}</RoleGate>

      <Card padding="md" className="mb-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Gift className="size-4 text-brand" aria-hidden />
          <h2 className="text-sm font-semibold text-text">{t('adminA.rules.currentVersion', { version: fmt.num(current.version) })}</h2>
          <span className="text-xs text-text-3">{t('adminA.rules.effectiveSince', { date: fmt.date(current.effectiveFrom) })}</span>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 xl:grid-cols-6">
          <div><dt className="text-xs text-text-3">{t('adminA.rules.inviterBonus')}</dt><dd className="font-semibold tabular text-text">{fmt.pct(current.inviterBonusPct, 1)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.inviteeBonus')}</dt><dd className="font-semibold tabular text-text">{fmt.pct(current.inviteeBonusPct, 1)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.cap')}</dt><dd className="font-semibold tabular text-text">{fmt.money(current.capPerReferral)}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.clawback')}</dt><dd className="font-semibold tabular text-text">{fmt.num(current.clawbackOnEarlyExitDays)} {t('common.days')}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.requiresKyc')}</dt><dd className="font-semibold text-text">{current.requiresKycApproved ? t('common.yes') : t('common.no')}</dd></div>
          <div><dt className="text-xs text-text-3">{t('adminA.rules.tiers')}</dt><dd className="text-xs text-text">{current.tiers.map((x) => `${x.name} ≥${fmt.num(x.minReferrals)} ×${fmt.num(x.bonusMultiplier, 2)}`).join(' · ')}</dd></div>
        </dl>
      </Card>

      <Tabs<Tab> size="sm" value={tab} onChange={setTab} className="mb-4" items={[{ value: 'editor', label: t('adminA.rules.tabEditor') }, { value: 'history', label: t('adminA.rules.tabHistory'), count: fmt.num(s.affiliateRules.length) }]} />

      {tab === 'editor' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
          <div className="flex flex-col gap-4">
            <Card padding="md">
              <h3 className="mb-3 text-sm font-semibold text-text">{t('adminA.rules.bonuses')}</h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <NumberField label={t('adminA.rules.inviterBonus')} value={draft.inviterBonusPct} onChange={(v) => set('inviterBonusPct', v ?? 0)} min={0} max={20} decimals suffix="%" disabled={!canPublish} />
                <NumberField label={t('adminA.rules.inviteeBonus')} value={draft.inviteeBonusPct} onChange={(v) => set('inviteeBonusPct', v ?? 0)} min={0} max={20} decimals suffix="%" disabled={!canPublish} />
                <NumberField label={t('adminA.rules.cap')} value={draft.capPerReferral} onChange={(v) => set('capPerReferral', v ?? 0)} currency="BDT" min={0} disabled={!canPublish} />
                <NumberField label={t('adminA.rules.clawback')} value={draft.clawbackOnEarlyExitDays} onChange={(v) => set('clawbackOnEarlyExitDays', v ?? 0)} min={0} max={730} stepper disabled={!canPublish} hint={t('adminA.rules.clawbackHint')} />
              </div>
              <div className="mt-3">
                <Checkbox label={t('adminA.rules.requiresKyc')} hint={t('adminA.rules.requiresKycHint')} checked={draft.requiresKycApproved} onChange={(e) => set('requiresKycApproved', e.target.checked)} disabled={!canPublish} />
              </div>
            </Card>

            <Card padding="md">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-text">{t('adminA.rules.tiers')}</h3>
                  <p className="text-xs text-text-3">{t('adminA.rules.tiersHint')}</p>
                </div>
                <Button size="xs" variant="secondary" icon={<Plus />} disabled={!canPublish} onClick={() => set('tiers', [...draft.tiers, { minReferrals: (draft.tiers[draft.tiers.length - 1]?.minReferrals ?? 0) + 10, name: '', bonusMultiplier: 1 }])}>{t('adminA.rules.addTier')}</Button>
              </div>
              <div className="flex flex-col gap-2">
                {draft.tiers.map((tier, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2 rounded-md border border-line bg-surface-2/50 p-2">
                    <Input size="sm" label={t('adminA.rules.tierName')} value={tier.name} onChange={(e) => setTier(i, { name: e.target.value })} disabled={!canPublish} />
                    <NumberField size="sm" label={t('adminA.rules.minReferrals')} value={tier.minReferrals} onChange={(v) => setTier(i, { minReferrals: v ?? 0 })} min={0} disabled={!canPublish} />
                    <NumberField size="sm" label={t('adminA.rules.multiplier')} value={tier.bonusMultiplier} onChange={(v) => setTier(i, { bonusMultiplier: v ?? 1 })} min={1} max={5} decimals step={0.05} disabled={!canPublish} />
                    <Button size="sm" variant="ghost" iconOnly aria-label={t('common.remove')} icon={<Trash2 />} disabled={!canPublish || draft.tiers.length <= 1} onClick={() => set('tiers', draft.tiers.filter((_, j) => j !== i))} />
                  </div>
                ))}
              </div>
            </Card>

            <Card padding="md">
              <h3 className="mb-3 text-sm font-semibold text-text">{t('adminA.rules.publishing')}</h3>
              <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
                <Input type="date" label={t('adminA.rules.effectiveFrom')} value={todayLocal(new Date(draft.effectiveFrom))} min={todayLocal()} onChange={(e) => set('effectiveFrom', e.target.value ? new Date(`${e.target.value}T00:00:00`).toISOString() : new Date().toISOString())} disabled={!canPublish} />
                <Textarea label={t('adminA.rules.changeNote')} value={draft.note ?? ''} onChange={(e) => set('note', e.target.value)} rows={2} disabled={!canPublish} placeholder={t('adminA.rules.changeNotePlaceholder')} />
              </div>
            </Card>

            {errors.length > 0 && (
              <InfoBanner tone="danger" title={t('adminA.rules.invalid')}>
                <ul className="list-disc pl-4">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </InfoBanner>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="ghost" icon={<RotateCcw />} onClick={() => setDraft(fromRules(current))}>{t('common.reset')}</Button>
              <Button variant="primary" icon={<Send />} disabled={!canPublish || errors.length > 0} onClick={() => setConfirm(true)}>{t('adminA.rules.publishVersion', { version: fmt.num(current.version + 1) })}</Button>
            </div>
          </div>

          <Card padding="md" className="self-start">
            <h3 className="mb-1 text-sm font-semibold text-text">{t('adminA.rules.bonusPreview')}</h3>
            <p className="mb-3 text-xs text-text-3">{t('adminA.rules.bonusPreviewHint')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField size="sm" label={t('adminA.rules.firstPurchase')} value={sample} onChange={setSample} currency="BDT" min={0} />
              <NumberField size="sm" label={t('adminA.rules.inviterQualified')} value={sampleRefs} onChange={setSampleRefs} min={0} stepper />
            </div>
            {preview && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-line p-3">
                  <p className="mb-1 text-xs font-semibold text-text-3">v{fmt.num(current.version)}</p>
                  <DetailList>
                    <Row label={t('adminA.rules.inviterBonus')} value={fmt.money(preview.cur.inviter)} />
                    <Row label={t('adminA.rules.inviteeBonus')} value={fmt.money(preview.cur.invitee)} />
                    <Row label={t('adminA.rules.tier')} value={`${preview.cur.tier} ×${fmt.num(preview.cur.multiplier, 2)}`} />
                  </DetailList>
                </div>
                <div className="rounded-md border border-brand bg-brand-soft/40 p-3">
                  <p className="mb-1 text-xs font-semibold text-brand">{t('adminA.rules.simDraft')}</p>
                  <DetailList>
                    <Row label={t('adminA.rules.inviterBonus')} value={fmt.money(preview.dr.inviter)} strong />
                    <Row label={t('adminA.rules.inviteeBonus')} value={fmt.money(preview.dr.invitee)} strong />
                    <Row label={t('adminA.rules.tier')} value={`${preview.dr.tier} ×${fmt.num(preview.dr.multiplier, 2)}`} />
                  </DetailList>
                  {preview.dr.capped && <p className="mt-1 text-2xs text-warn">{t('adminA.rules.capped')}</p>}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'history' && (
        <div className="flex flex-col gap-5">
          <VersionHistory<AffiliateRules> versions={s.affiliateRules} fields={fields} />
          <AuditTrail targetType="affiliate_rules" initial={8} compact />
        </div>
      )}

      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={publish} loading={busy} title={t('adminA.rules.confirmTitle', { version: fmt.num(current.version + 1) })} description={t('adminA.rules.affConfirmBody', { date: fmt.date(draft.effectiveFrom, 'long') })} confirmLabel={t('adminA.rules.publish')} />
    </>
  );
}
