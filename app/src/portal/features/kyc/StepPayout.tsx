import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { RadioGroup } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import type { PayoutAccount } from '@/data/types';
import { saveKycStep } from '@/portal/lib/dataAdapter';
import { BANKS, PAYOUT_TYPES, isValidBdMobile } from './kycOptions';
import { StepShell, type StepProps } from './StepShell';

type PayoutType = PayoutAccount['type'];

export function StepPayout({ user, onNext, onBack }: StepProps) {
  const { t } = useT();
  const toast = useToast();
  const p = user.kyc.payout;
  const [type, setType] = useState<PayoutType>(p?.type ?? 'bkash');
  const [accountName, setAccountName] = useState(p?.accountName ?? user.name);
  const [accountNumber, setAccountNumber] = useState(p?.accountNumber ?? '');
  const [bankName, setBankName] = useState(p?.bankName ?? '');
  const [branch, setBranch] = useState(p?.branch ?? '');
  const [routing, setRouting] = useState(p?.routingNumber ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const isBank = type === 'bank';

  const submit = () => {
    const e: Record<string, string> = {};
    if (accountName.trim().length < 3) e.accountName = t('portalA.kyc.err.name');
    if (isBank) {
      if (!bankName) e.bankName = t('portalA.kyc.err.required');
      if (!/^\d{8,20}$/.test(accountNumber.replace(/\s/g, ''))) e.accountNumber = t('portalA.kyc.err.bankAccount');
      if (routing && !/^\d{9}$/.test(routing)) e.routing = t('portalA.kyc.err.routing');
    } else if (!isValidBdMobile(accountNumber)) e.accountNumber = t('portalA.kyc.err.mfsNumber');
    setErrors(e);
    if (Object.keys(e).length) return;
    const payout: PayoutAccount = isBank
      ? { type, accountName: accountName.trim(), accountNumber: accountNumber.replace(/\s/g, ''), bankName, branch: branch.trim() || undefined, routingNumber: routing || undefined }
      : { type, accountName: accountName.trim(), accountNumber: accountNumber.replace(/[^\d+]/g, '') };
    setLoading(true);
    const res = saveKycStep(user.id, { payout });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  return (
    <StepShell title={t('portalA.kyc.payout.title')} description={t('portalA.kyc.payout.desc')} onBack={onBack} onSubmit={submit} loading={loading}>
      <RadioGroup<PayoutType>
        label={t('portalA.kyc.payout.type')}
        variant="inline"
        value={type}
        onChange={(v) => {
          setType(v);
          setAccountNumber('');
          setErrors({});
        }}
        options={PAYOUT_TYPES.map((v) => ({ value: v, label: t(`portalA.kyc.opts.payout.${v}`) }))}
      />
      <Input label={t('portalA.kyc.payout.accountName')} value={accountName} onChange={(e) => setAccountName(e.target.value)} error={errors.accountName} hint={t('portalA.kyc.payout.accountNameHint')} required />
      {isBank ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t('portalA.kyc.payout.bank')} value={bankName} onChange={setBankName} options={BANKS.map((b) => ({ value: b, label: b }))} placeholder={t('common.select')} error={errors.bankName} required />
            <Input label={t('portalA.kyc.payout.branch')} value={branch} onChange={(e) => setBranch(e.target.value)} optionalText={t('common.optional')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('portalA.kyc.payout.accountNumber')} inputMode="numeric" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/[^\d\s]/g, '').slice(0, 24))} error={errors.accountNumber} required />
            <Input label={t('portalA.kyc.payout.routing')} inputMode="numeric" value={routing} onChange={(e) => setRouting(e.target.value.replace(/\D/g, '').slice(0, 9))} error={errors.routing} optionalText={t('common.optional')} hint={t('portalA.kyc.payout.routingHint')} />
          </div>
        </>
      ) : (
        <Input label={t('portalA.kyc.payout.mfsNumber', { provider: t(`portalA.kyc.opts.payout.${type}`) })} type="tel" inputMode="tel" placeholder="01XXXXXXXXX" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} error={errors.accountNumber} hint={t('portalA.kyc.payout.mfsHint')} required wrapperClassName="sm:max-w-sm" />
      )}
      <p className="text-xs text-text-3">{t('portalA.kyc.payout.note')}</p>
    </StepShell>
  );
}
