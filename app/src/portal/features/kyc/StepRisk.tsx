import { useState } from 'react';
import { RadioGroup } from '@/components/ui/Radio';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { format } from '@/data';
import { saveKycStep } from '@/portal/lib/dataAdapter';
import { useKycDraft } from '@/portal/lib/kycDraft';
import { RISK_QUESTIONS, riskBand, riskScoreFrom } from './kycOptions';
import { StepShell, type StepProps } from './StepShell';

export function StepRisk({ user, onNext, onBack }: StepProps) {
  const { t, lang } = useT();
  const toast = useToast();
  const { draft } = useKycDraft(user.id);
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    const stored = user.kyc.riskAnswers;
    if (stored && stored.length === RISK_QUESTIONS.length) return Object.fromEntries(RISK_QUESTIONS.map((q, i) => [q.id, stored[i]]));
    return draft?.riskAnswers ?? {};
  });
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const answered = RISK_QUESTIONS.filter((q) => answers[q.id]).length;
  const complete = answered === RISK_QUESTIONS.length;
  const score = complete ? riskScoreFrom(answers) : undefined;

  const submit = () => {
    if (!complete || score === undefined) {
      setError(t('portalA.kyc.err.riskIncomplete'));
      return;
    }
    setLoading(true);
    const res = saveKycStep(user.id, { riskScore: score, riskAnswers: RISK_QUESTIONS.map((q) => answers[q.id]) });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  return (
    <StepShell title={t('portalA.kyc.risk.title')} description={t('portalA.kyc.risk.desc')} onBack={onBack} onSubmit={submit} loading={loading} footerNote={<span className="tabular">{t('portalA.kyc.risk.answered', { n: answered, total: RISK_QUESTIONS.length })}</span>}>
      <ol className="flex flex-col gap-5">
        {RISK_QUESTIONS.map((q, i) => (
          <li key={q.id}>
            <RadioGroup<string>
              label={`${format.localiseDigits(i + 1, lang)}. ${t(`portalA.kyc.risk.q.${q.id}.text`)}`}
              value={q.options.find((o) => o.score === answers[q.id])?.id}
              onChange={(id) => {
                const opt = q.options.find((o) => o.id === id);
                if (opt) {
                  setAnswers((a) => ({ ...a, [q.id]: opt.score }));
                  setError(undefined);
                }
              }}
              options={q.options.map((o) => ({ value: o.id, label: t(`portalA.kyc.risk.q.${q.id}.${o.id}`) }))}
            />
          </li>
        ))}
      </ol>
      {score !== undefined && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-2/60 p-4" aria-live="polite">
          <div>
            <p className="text-xs uppercase tracking-wider text-text-3">{t('portalA.kyc.risk.yourScore')}</p>
            <p className="font-display text-2xl font-semibold tabular text-text">
              {format.localiseDigits(score, lang)}
              <span className="text-sm font-normal text-text-3">/{format.localiseDigits(10, lang)}</span>
            </p>
          </div>
          <Badge tone={riskBand(score) === 'conservative' ? 'info' : riskBand(score) === 'balanced' ? 'brand' : 'gold'}>{t(`portalA.kyc.risk.band.${riskBand(score)}`)}</Badge>
          <p className="basis-full text-xs text-text-3">{t('portalA.kyc.risk.scoreNote')}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </StepShell>
  );
}
