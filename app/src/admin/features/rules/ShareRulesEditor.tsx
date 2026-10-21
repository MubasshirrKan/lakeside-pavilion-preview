// Share rules editor: maturity, minimum hold, penalty tiers (editable rows),
// buy-back windows, cool-off, holding cap, effective date and note. Validation
// comes from rulesAdmin.validateShareRules on the draft.

import { Plus, Trash2 } from 'lucide-react';
import { Button, Card, Input, NumberField, Select, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { rulesAdmin, type ShareRules } from '@/data';
import { InfoBanner, todayLocal, useFmt } from '@/admin/features/shared';

export type ShareRulesDraft = Omit<ShareRules, 'version' | 'changedBy'>;

export function draftFromRules(r: ShareRules): ShareRulesDraft {
  return {
    effectiveFrom: new Date().toISOString(),
    maturityMonths: r.maturityMonths,
    minHoldDays: r.minHoldDays,
    penaltyTiers: r.penaltyTiers.map((t) => ({ ...t })),
    buyBackWindows: r.buyBackWindows.map((w) => ({ month: w.month, days: [w.days[0], w.days[1]] })),
    coolOffHours: r.coolOffHours,
    maxSharesPerInvestorPct: r.maxSharesPerInvestorPct,
    note: '',
  };
}

export function validateDraft(d: ShareRulesDraft, version: number): string[] {
  return rulesAdmin.validateShareRules({ ...d, version });
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export interface ShareRulesEditorProps {
  draft: ShareRulesDraft;
  onChange: (next: ShareRulesDraft) => void;
  errors: string[];
  disabled?: boolean;
}

export function ShareRulesEditor({ draft, onChange, errors, disabled }: ShareRulesEditorProps) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const set = <K extends keyof ShareRulesDraft>(k: K, v: ShareRulesDraft[K]) => onChange({ ...draft, [k]: v });
  const months = (lang === 'bn' ? MONTHS_BN : MONTHS).map((m, i) => ({ value: String(i + 1), label: m }));
  const effectiveLocal = todayLocal(new Date(draft.effectiveFrom));

  return (
    <div className="flex flex-col gap-4">
      <Card padding="md">
        <h3 className="mb-3 text-sm font-semibold text-text">{t('adminA.rules.holding')}</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <NumberField label={t('adminA.rules.maturityMonths')} value={draft.maturityMonths} onChange={(v) => set('maturityMonths', v ?? 0)} min={1} max={60} stepper disabled={disabled} hint={t('adminA.rules.maturityHint')} />
          <NumberField label={t('adminA.rules.minHoldDays')} value={draft.minHoldDays} onChange={(v) => set('minHoldDays', v ?? 0)} min={0} stepper disabled={disabled} hint={t('adminA.rules.minHoldHint')} />
          <NumberField label={t('adminA.rules.coolOffHours')} value={draft.coolOffHours} onChange={(v) => set('coolOffHours', v ?? 0)} min={0} max={168} stepper disabled={disabled} hint={t('adminA.rules.coolOffHint')} />
          <NumberField label={t('adminA.rules.maxPct')} value={draft.maxSharesPerInvestorPct} onChange={(v) => set('maxSharesPerInvestorPct', v ?? 0)} min={1} max={100} decimals suffix="%" disabled={disabled} hint={t('adminA.rules.maxPctHint')} />
        </div>
      </Card>

      <Card padding="md">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-text">{t('adminA.rules.penaltyTiers')}</h3>
            <p className="text-xs text-text-3">{t('adminA.rules.penaltyTiersHint')}</p>
          </div>
          <Button size="xs" variant="secondary" icon={<Plus />} disabled={disabled} onClick={() => {
            const last = draft.penaltyTiers[draft.penaltyTiers.length - 1];
            set('penaltyTiers', [...draft.penaltyTiers, { fromDay: last ? last.toDay : draft.minHoldDays, toDay: (last ? last.toDay : draft.minHoldDays) + 90, penaltyPct: 1 }]);
          }}>
            {t('adminA.rules.addTier')}
          </Button>
        </div>
        {draft.penaltyTiers.length === 0 ? (
          <p className="text-sm text-text-3">{t('adminA.rules.noTiers')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {draft.penaltyTiers.map((tier, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2 rounded-md border border-line bg-surface-2/50 p-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto]">
                <span className="hidden pb-2.5 text-xs font-medium text-text-3 sm:block">#{fmt.num(i + 1)}</span>
                <NumberField size="sm" label={t('adminA.rules.fromDay')} value={tier.fromDay} onChange={(v) => set('penaltyTiers', draft.penaltyTiers.map((x, j) => (j === i ? { ...x, fromDay: v ?? 0 } : x)))} min={0} disabled={disabled} />
                <NumberField size="sm" label={t('adminA.rules.toDay')} value={tier.toDay} onChange={(v) => set('penaltyTiers', draft.penaltyTiers.map((x, j) => (j === i ? { ...x, toDay: v ?? 0 } : x)))} min={1} disabled={disabled} />
                <NumberField size="sm" label={t('adminA.rules.penaltyPct')} value={tier.penaltyPct} onChange={(v) => set('penaltyTiers', draft.penaltyTiers.map((x, j) => (j === i ? { ...x, penaltyPct: v ?? 0 } : x)))} min={0} max={50} decimals suffix="%" disabled={disabled} />
                <Button size="sm" variant="ghost" iconOnly aria-label={t('common.remove')} icon={<Trash2 />} disabled={disabled} onClick={() => set('penaltyTiers', draft.penaltyTiers.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card padding="md">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-text">{t('adminA.rules.windows')}</h3>
            <p className="text-xs text-text-3">{t('adminA.rules.windowsHint')}</p>
          </div>
          <Button size="xs" variant="secondary" icon={<Plus />} disabled={disabled} onClick={() => set('buyBackWindows', [...draft.buyBackWindows, { month: 1, days: [1, 15] }])}>
            {t('adminA.rules.addWindow')}
          </Button>
        </div>
        {draft.buyBackWindows.length === 0 ? (
          <p className="text-sm text-text-3">{t('adminA.rules.noWindows')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {draft.buyBackWindows.map((w, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2 rounded-md border border-line bg-surface-2/50 p-2">
                <Select size="sm" label={t('adminA.rules.month')} value={String(w.month)} onChange={(v) => set('buyBackWindows', draft.buyBackWindows.map((x, j) => (j === i ? { ...x, month: Number(v) } : x)))} options={months} disabled={disabled} />
                <NumberField size="sm" label={t('adminA.rules.dayFrom')} value={w.days[0]} onChange={(v) => set('buyBackWindows', draft.buyBackWindows.map((x, j) => (j === i ? { ...x, days: [v ?? 1, x.days[1]] } : x)))} min={1} max={31} disabled={disabled} />
                <NumberField size="sm" label={t('adminA.rules.dayTo')} value={w.days[1]} onChange={(v) => set('buyBackWindows', draft.buyBackWindows.map((x, j) => (j === i ? { ...x, days: [x.days[0], v ?? 1] } : x)))} min={1} max={31} disabled={disabled} />
                <Button size="sm" variant="ghost" iconOnly aria-label={t('common.remove')} icon={<Trash2 />} disabled={disabled} onClick={() => set('buyBackWindows', draft.buyBackWindows.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card padding="md">
        <h3 className="mb-3 text-sm font-semibold text-text">{t('adminA.rules.publishing')}</h3>
        <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
          <Input type="date" label={t('adminA.rules.effectiveFrom')} value={effectiveLocal} min={todayLocal()} onChange={(e) => set('effectiveFrom', e.target.value ? new Date(`${e.target.value}T00:00:00`).toISOString() : new Date().toISOString())} disabled={disabled} hint={t('adminA.rules.effectiveHint')} />
          <Textarea label={t('adminA.rules.changeNote')} value={draft.note ?? ''} onChange={(e) => set('note', e.target.value)} rows={2} disabled={disabled} placeholder={t('adminA.rules.changeNotePlaceholder')} />
        </div>
      </Card>

      {errors.length > 0 && (
        <InfoBanner tone="danger" title={t('adminA.rules.invalid')}>
          <ul className="list-disc pl-4">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </InfoBanner>
      )}
    </div>
  );
}
