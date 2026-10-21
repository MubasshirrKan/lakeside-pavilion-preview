import { useMemo, useState } from 'react';
import { PenLine } from 'lucide-react';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { currentShareRules, format, useStore } from '@/data';
import { saveKycStep, submitKyc, validateKyc } from '@/portal/lib/dataAdapter';
import { useKycDraft } from '@/portal/lib/kycDraft';
import { StepShell, type StepProps } from './StepShell';

export function StepTerms({ user, onNext, onBack }: StepProps) {
  const { t, lang } = useT();
  const toast = useToast();
  const { draft, update } = useKycDraft(user.id);
  const rules = useStore((st) => currentShareRules(st.state));
  const [typed, setTyped] = useState(draft?.signatureName ?? '');
  const [agree, setAgree] = useState(false);
  const [risk, setRisk] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => new Date().toISOString());

  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const nameMatches = norm(typed) === norm(user.name);
  const missing = useMemo(() => validateKyc({ ...user.kyc, termsSignedAt: now }, 2).missing, [user.kyc, now]);

  const submit = () => {
    const e: Record<string, string> = {};
    if (!nameMatches) e.typed = t('portalA.kyc.err.signatureName', { name: user.name });
    if (!agree) e.agree = t('portalA.kyc.err.agree');
    if (!risk) e.risk = t('portalA.kyc.err.agree');
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const signedAt = new Date().toISOString();
    const saved = saveKycStep(user.id, { termsSignedAt: signedAt });
    if (!saved.ok) {
      setLoading(false);
      toast.error(t('common.errorTitle'), saved.error);
      return;
    }
    update({ signatureName: typed.trim() });
    const res = submitKyc(user.id);
    setLoading(false);
    if (!res.ok) {
      toast.error(t('portalA.kyc.terms.submitFailed'), res.error);
      return;
    }
    toast.success(t('portalA.kyc.terms.submitted'));
    onNext();
  };

  const tiers = rules.penaltyTiers.map((p) => `${format.localiseDigits(p.fromDay, lang)}–${format.localiseDigits(p.toDay, lang)} ${t('common.days')}: ${format.pct(p.penaltyPct, lang, 1)}`).join('; ');

  return (
    <StepShell title={t('portalA.kyc.terms.title')} description={t('portalA.kyc.terms.desc')} onBack={onBack} onSubmit={submit} loading={loading} nextLabel={t('portalA.kyc.terms.signAndSubmit')} savedHint={false}>
      <div className="max-h-64 overflow-y-auto rounded-lg border border-line bg-surface-2/40 p-4 text-sm leading-relaxed text-text-2 scroll-thin" tabIndex={0} aria-label={t('portalA.kyc.terms.title')}>
        <h3 className="font-medium text-text">{t('portalA.kyc.terms.h1')}</h3>
        <p className="mt-1">{t('portalA.kyc.terms.p1')}</p>
        <h3 className="mt-4 font-medium text-text">{t('portalA.kyc.terms.h2')}</h3>
        <p className="mt-1">{t('portalA.kyc.terms.p2', { months: format.localiseDigits(rules.maturityMonths, lang), minHold: format.localiseDigits(rules.minHoldDays, lang), tiers })}</p>
        <h3 className="mt-4 font-medium text-text">{t('portalA.kyc.terms.h3')}</h3>
        <p className="mt-1">{t('portalA.kyc.terms.p3')}</p>
        <h3 className="mt-4 font-medium text-text">{t('portalA.kyc.terms.h4')}</h3>
        <p className="mt-1">{t('portalA.kyc.terms.p4')}</p>
        <h3 className="mt-4 font-medium text-text">{t('portalA.kyc.terms.h5')}</h3>
        <p className="mt-1">{t('portalA.kyc.terms.p5')}</p>
      </div>

      {missing.length > 0 && (
        <div className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-text-2">
          <p className="font-medium text-text">{t('portalA.kyc.terms.missingTitle')}</p>
          <p className="mt-0.5">{t('portalA.kyc.terms.missingHint')}: {missing.join(', ')}</p>
        </div>
      )}

      <Checkbox checked={agree} onChange={(e) => setAgree(e.target.checked)} error={errors.agree} label={t('portalA.kyc.terms.agree')} />
      <Checkbox checked={risk} onChange={(e) => setRisk(e.target.checked)} error={errors.risk} label={t('portalA.kyc.terms.riskAck')} />

      <div className="rounded-lg border border-line p-4">
        <p className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-text">
          <PenLine className="size-4 text-accent" /> {t('portalA.kyc.terms.esign')}
        </p>
        <Input label={t('portalA.kyc.terms.typeName', { name: user.name })} value={typed} onChange={(e) => setTyped(e.target.value)} error={errors.typed} autoComplete="off" required />
        {typed && (
          <p className="mt-3 font-display text-2xl italic text-text" style={{ fontFamily: '"Manrope", cursive' }} aria-hidden>
            {typed}
          </p>
        )}
        <p className="mt-2 text-xs text-text-3 tabular">
          {t('portalA.kyc.terms.timestamp')}: {format.dateTime(now, lang)}
        </p>
      </div>
    </StepShell>
  );
}
