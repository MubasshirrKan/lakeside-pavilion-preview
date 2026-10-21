import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { useT } from '@/i18n/useT';
import { usePrefs } from '@/i18n/prefs';
import { cn } from '@/lib/cn';
import type { User } from '@/data/types';
import { registerAccount } from '@/portal/lib/dataAdapter';
import { COUNTRIES } from '@/portal/lib/bdGeo';
import { getPendingRegistration, savePendingRegistration } from '@/portal/lib/kycDraft';
import { clearAcquisition, getAcquisition } from '@/lib/acquisition';
import { isValidEmail, passwordStrength } from './kycOptions';
import { StepShell } from './StepShell';
import { appPath } from '@/lib/config';

export interface StepAccountProps {
  phone: string;
  onCreated: (user: User) => void;
  onBack: () => void;
}

export function StepAccount({ phone, onCreated, onBack }: StepAccountProps) {
  const { t } = useT();
  const { lang, currency } = usePrefs();
  const pending = getPendingRegistration();
  const [name, setName] = useState(pending?.name ?? '');
  const [email, setEmail] = useState(pending?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [isNrb, setIsNrb] = useState(pending?.isNrb ?? false);
  const [country, setCountry] = useState(pending?.country ?? 'BD');
  const acquisition = getAcquisition();
  const [referral, setReferral] = useState(pending?.referralCode ?? acquisition?.ref ?? new URLSearchParams(window.location.search).get('ref')?.toUpperCase() ?? '');
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(password);

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 3) e.name = t('portalA.kyc.err.name');
    if (!isValidEmail(email)) e.email = t('portalA.kyc.err.email');
    if (password.length < 8) e.password = t('portalA.kyc.err.passwordShort');
    else if (strength < 2) e.password = t('portalA.kyc.err.passwordWeak');
    if (confirm !== password) e.confirm = t('portalA.kyc.err.passwordMatch');
    if (isNrb && (!country || country === 'BD')) e.country = t('portalA.kyc.err.country');
    if (!agree) e.agree = t('portalA.kyc.err.agree');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    setLoading(true);
    const res = registerAccount({ name, phone, email, password, country: isNrb ? country : 'BD', isNrb, referralCode: referral.trim() || undefined, lang, currency, acquisition });
    setLoading(false);
    if (!res.ok) {
      const field = res.code === 'DUPLICATE_EMAIL' || res.code === 'INVALID_EMAIL' ? 'email' : res.code === 'INVALID_REFERRAL' ? 'referral' : res.code === 'INVALID_NAME' ? 'name' : 'form';
      setErrors({ [field]: res.error });
      return;
    }
    savePendingRegistration(null);
    clearAcquisition();
    onCreated(res.user);
  };

  const strengthLabel = [t('portalA.kyc.pw.veryWeak'), t('portalA.kyc.pw.weak'), t('portalA.kyc.pw.fair'), t('portalA.kyc.pw.good'), t('portalA.kyc.pw.strong')][strength];

  return (
    <StepShell title={t('portalA.kyc.account.title')} description={t('portalA.kyc.account.desc')} onBack={onBack} onSubmit={submit} loading={loading} nextLabel={t('portalA.kyc.account.create')} savedHint={false}>
      {errors.form && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
          {errors.form}
        </p>
      )}
      <Input label={t('auth.phone')} value={phone} readOnly disabled hint={t('portalA.kyc.account.phoneVerified')} />
      <Input label={t('portalA.kyc.account.fullName')} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} hint={t('portalA.kyc.account.fullNameHint')} autoComplete="name" required />
      <Input label={t('auth.email')} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t('auth.password')}
          type={showPw ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete="new-password"
          required
          trailing={
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? t('portalA.kyc.pw.hide') : t('portalA.kyc.pw.show')} className="text-text-3 hover:text-text">
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />
        <Input label={t('portalA.kyc.account.confirmPassword')} type={showPw ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" required />
      </div>
      {password && (
        <div className="-mt-2" aria-live="polite">
          <div className="flex gap-1" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn('h-1 flex-1 rounded-pill', i < strength ? (strength <= 1 ? 'bg-danger' : strength === 2 ? 'bg-warn' : 'bg-success') : 'bg-line')} />
            ))}
          </div>
          <p className="mt-1 text-xs text-text-3">
            {t('portalA.kyc.pw.strength')}: {strengthLabel}
          </p>
        </div>
      )}

      <div className="rounded-lg border border-line bg-surface-2/50 p-4">
        <Switch checked={isNrb} onChange={setIsNrb} label={t('user.nrb')} description={t('portalA.kyc.account.nrbHint')} labelFirst />
        {isNrb && (
          <div className="mt-4">
            <Select label={t('portalA.kyc.account.countryOfResidence')} value={country} onChange={setCountry} options={COUNTRIES.filter((c) => c.code !== 'BD').map((c) => ({ value: c.code, label: c.name }))} placeholder={t('common.select')} error={errors.country} required />
          </div>
        )}
      </div>

      <Input label={t('user.referralCode')} value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} error={errors.referral} optionalText={t('common.optional')} hint={t('portalA.kyc.account.referralHint')} />

      <Checkbox
        checked={agree}
        onChange={(e) => setAgree(e.target.checked)}
        error={errors.agree}
        label={
          <span>
            {t('portalA.kyc.account.agreePrefix')}{' '}
            <a href={appPath('/support/guide')} target="_blank" rel="noreferrer" className="font-medium">
              {t('portalA.kyc.account.privacyNotice')}
            </a>
          </span>
        }
      />
    </StepShell>
  );
}
