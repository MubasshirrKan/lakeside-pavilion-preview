import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { NumberField } from '@/components/ui/NumberField';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { format } from '@/data';
import type { Nominee } from '@/data/types';
import { saveKycStep } from '@/portal/lib/dataAdapter';
import { useKycDraft } from '@/portal/lib/kycDraft';
import { RELATIONS, isValidBdMobile, isValidNid } from './kycOptions';
import { StepShell, type StepProps } from './StepShell';

const empty = (sharePct: number): Nominee => ({ name: '', relation: '', nid: '', sharePct, phone: '' });

export function StepNominee({ user, onNext, onBack }: StepProps) {
  const { t, lang } = useT();
  const toast = useToast();
  const { draft } = useKycDraft(user.id);
  const initial: Nominee[] = user.kyc.nominees?.length ? user.kyc.nominees : user.kyc.nominee ? [user.kyc.nominee, ...(draft?.secondaryNominee ? [draft.secondaryNominee] : [])] : [empty(100)];
  const [nominees, setNominees] = useState<Nominee[]>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const total = nominees.reduce((a, n) => a + (Number(n.sharePct) || 0), 0);

  const set = (i: number, patch: Partial<Nominee>) => setNominees((list) => list.map((n, j) => (j === i ? { ...n, ...patch } : n)));

  const add = () => {
    if (nominees.length >= 2) return;
    const first = Math.min(100, Math.max(0, nominees[0].sharePct));
    setNominees([{ ...nominees[0], sharePct: first === 100 ? 50 : first }, empty(first === 100 ? 50 : 100 - first)]);
  };

  const remove = (i: number) => {
    const rest = nominees.filter((_, j) => j !== i);
    if (rest.length === 1) rest[0] = { ...rest[0], sharePct: 100 };
    setNominees(rest);
  };

  const submit = () => {
    const e: Record<string, string> = {};
    nominees.forEach((n, i) => {
      if (n.name.trim().length < 3) e[`${i}.name`] = t('portalA.kyc.err.name');
      if (!n.relation) e[`${i}.relation`] = t('portalA.kyc.err.required');
      if (!isValidNid(n.nid)) e[`${i}.nid`] = t('portalA.kyc.err.nid');
      if (n.phone && !isValidBdMobile(n.phone)) e[`${i}.phone`] = t('portalA.kyc.err.phone');
      if (!(n.sharePct > 0 && n.sharePct <= 100)) e[`${i}.sharePct`] = t('portalA.kyc.err.sharePct');
      if (n.nid && n.nid === user.kyc.idNumber) e[`${i}.nid`] = t('portalA.kyc.err.nomineeSelf');
    });
    if (total !== 100) e.total = t('portalA.kyc.err.shareTotal');
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const clean = nominees.map((n) => ({ ...n, name: n.name.trim(), nid: n.nid.replace(/\D/g, ''), phone: n.phone?.trim() || undefined }));
    const res = saveKycStep(user.id, { nominees: clean, nominee: clean[0] });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  return (
    <StepShell title={t('portalA.kyc.nominee.title')} description={t('portalA.kyc.nominee.desc')} onBack={onBack} onSubmit={submit} loading={loading}>
      {nominees.map((n, i) => (
        <fieldset key={i} className="rounded-lg border border-line p-4">
          <legend className="flex w-full items-center justify-between px-1 text-sm font-medium text-text">
            <span>{i === 0 ? t('portalA.kyc.nominee.primary') : t('portalA.kyc.nominee.secondary')}</span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('kyc.nomineeName')} value={n.name} onChange={(e) => set(i, { name: e.target.value })} error={errors[`${i}.name`]} required />
            <Select label={t('kyc.relation')} value={n.relation} onChange={(v) => set(i, { relation: v })} options={RELATIONS.map((r) => ({ value: r, label: t(`portalA.kyc.opts.relation.${r}`) }))} placeholder={t('common.select')} error={errors[`${i}.relation`]} required />
            <Input label={t('portalA.kyc.nominee.nid')} inputMode="numeric" value={n.nid} onChange={(e) => set(i, { nid: e.target.value.replace(/\D/g, '').slice(0, 17) })} error={errors[`${i}.nid`]} hint={t('portalA.kyc.identity.nidHint')} required />
            <Input label={t('portalA.kyc.nominee.phone')} type="tel" inputMode="tel" value={n.phone ?? ''} onChange={(e) => set(i, { phone: e.target.value })} error={errors[`${i}.phone`]} optionalText={t('common.optional')} />
            <NumberField label={t('kyc.sharePct')} value={n.sharePct} onChange={(v) => set(i, { sharePct: v ?? 0 })} min={1} max={100} suffix="%" stepper error={errors[`${i}.sharePct`]} />
          </div>
          {nominees.length > 1 && (
            <div className="mt-3 flex justify-end">
              <Button type="button" variant="ghost" size="sm" icon={<Trash2 />} onClick={() => remove(i)}>
                {t('common.remove')}
              </Button>
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn('text-sm tabular', total === 100 ? 'text-success' : 'text-danger')} aria-live="polite">
          {t('portalA.kyc.nominee.total')}: {format.localiseDigits(total, lang)}% {total === 100 ? '✓' : `(${t('portalA.kyc.err.shareTotal')})`}
        </p>
        {nominees.length < 2 && (
          <Button type="button" variant="secondary" size="sm" icon={<Plus />} onClick={add}>
            {t('portalA.kyc.nominee.addSecond')}
          </Button>
        )}
      </div>
      {errors.total && (
        <p role="alert" className="text-xs text-danger">
          {errors.total}
        </p>
      )}
    </StepShell>
  );
}
