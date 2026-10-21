import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { RadioGroup } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import type { KycProfile } from '@/data/types';
import { saveKycStep } from '@/portal/lib/dataAdapter';
import { INCOME_BANDS, OCCUPATIONS, SOURCES_OF_FUNDS, isValidTin } from './kycOptions';
import { StepShell, type StepProps } from './StepShell';

type IncomeBand = NonNullable<KycProfile['incomeBand']>;
type Pep = 'yes' | 'no';

export function StepProfile({ user, onNext, onBack }: StepProps) {
  const { t } = useT();
  const toast = useToast();
  const k = user.kyc;
  const [occupation, setOccupation] = useState(k.occupation ?? '');
  const [occupationOther, setOccupationOther] = useState(k.occupation && !OCCUPATIONS.includes(k.occupation as never) ? k.occupation : '');
  const [incomeBand, setIncomeBand] = useState<IncomeBand | ''>(k.incomeBand ?? '');
  const [source, setSource] = useState(k.sourceOfFunds ?? '');
  const [tin, setTin] = useState(k.tin ?? '');
  const [pep, setPep] = useState<Pep | undefined>(k.pep ? 'yes' : k.submittedAt || k.occupation ? 'no' : undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const occValue = OCCUPATIONS.includes(occupation as never) ? occupation : occupation ? 'other' : '';

  const submit = () => {
    const e: Record<string, string> = {};
    if (!occValue) e.occupation = t('portalA.kyc.err.required');
    if (occValue === 'other' && occupationOther.trim().length < 2) e.occupationOther = t('portalA.kyc.err.required');
    if (!incomeBand) e.incomeBand = t('portalA.kyc.err.required');
    if (!source) e.source = t('portalA.kyc.err.required');
    if (tin && !isValidTin(tin)) e.tin = t('portalA.kyc.err.tin');
    if (!pep) e.pep = t('portalA.kyc.err.pep');
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const res = saveKycStep(user.id, {
      occupation: occValue === 'other' ? occupationOther.trim() : occValue,
      incomeBand: incomeBand as IncomeBand,
      sourceOfFunds: source,
      tin: tin ? tin.replace(/\D/g, '') : undefined,
      pep: pep === 'yes',
    });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  const incomeLabel: Record<IncomeBand, string> = {
    '<25k': t('portalA.kyc.opts.income.lt25'),
    '25-50k': t('portalA.kyc.opts.income.b25_50'),
    '50-100k': t('portalA.kyc.opts.income.b50_100'),
    '100-250k': t('portalA.kyc.opts.income.b100_250'),
    '250k+': t('portalA.kyc.opts.income.gt250'),
  };

  return (
    <StepShell title={t('portalA.kyc.profile.title')} description={t('portalA.kyc.profile.desc')} onBack={onBack} onSubmit={submit} loading={loading}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={t('kyc.occupation')}
          value={occValue}
          onChange={(v) => setOccupation(v)}
          options={OCCUPATIONS.map((o) => ({ value: o, label: t(`portalA.kyc.opts.occupation.${o}`) }))}
          placeholder={t('common.select')}
          error={errors.occupation}
          required
        />
        {occValue === 'other' && <Input label={t('portalA.kyc.profile.occupationOther')} value={occupationOther} onChange={(e) => setOccupationOther(e.target.value)} error={errors.occupationOther} required />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t('kyc.incomeBand')} value={incomeBand} onChange={(v) => setIncomeBand(v as IncomeBand)} options={INCOME_BANDS.map((b) => ({ value: b, label: incomeLabel[b] }))} placeholder={t('common.select')} error={errors.incomeBand} hint={t('portalA.kyc.profile.incomeHint')} required />
        <Select label={t('kyc.sourceOfFunds')} value={source} onChange={setSource} options={SOURCES_OF_FUNDS.map((s) => ({ value: s, label: t(`portalA.kyc.opts.source.${s}`) }))} placeholder={t('common.select')} error={errors.source} required />
      </div>
      <Input label={t('portalA.kyc.profile.tin')} inputMode="numeric" value={tin} onChange={(e) => setTin(e.target.value.replace(/\D/g, '').slice(0, 12))} error={errors.tin} optionalText={t('common.optional')} hint={t('portalA.kyc.profile.tinHint')} wrapperClassName="sm:max-w-sm" />
      <RadioGroup<Pep>
        label={t('portalA.kyc.profile.pepQuestion')}
        hint={t('portalA.kyc.profile.pepHint')}
        value={pep}
        onChange={setPep}
        error={errors.pep}
        variant="cards"
        options={[
          { value: 'no', label: t('portalA.kyc.profile.pepNo') },
          { value: 'yes', label: t('portalA.kyc.profile.pepYes'), description: t('portalA.kyc.profile.pepYesDesc') },
        ]}
      />
    </StepShell>
  );
}
