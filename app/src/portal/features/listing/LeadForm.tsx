import { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { RadioGroup } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { usePrefs } from '@/i18n/prefs';
import type { Lead, LeadSource, Property, User } from '@/data/types';
import { createLead } from '@/portal/lib/dataAdapter';
import { isValidEmail, isValidIntlPhone } from '@/portal/features/kyc/kycOptions';

export function utmFromUrl(): Lead['utm'] | undefined {
  try {
    const q = new URLSearchParams(window.location.search);
    const utm = { source: q.get('utm_source') ?? undefined, medium: q.get('utm_medium') ?? undefined, campaign: q.get('utm_campaign') ?? undefined, ref: q.get('ref') ?? undefined };
    return Object.values(utm).some(Boolean) ? utm : undefined;
  } catch {
    return undefined;
  }
}

const BUDGETS = ['<1L', '1-5L', '5-20L', '20-50L', '50L+'] as const;
const TIMES = ['morning', 'afternoon', 'evening', 'anytime'] as const;

export interface LeadFormProps {
  property: Property;
  source: LeadSource;
  user?: User;
  /** Compact variant: name + phone only (brochure gate). */
  compact?: boolean;
  onDone?: (lead: Lead) => void;
}

export function LeadForm({ property, source, user, compact, onDone }: LeadFormProps) {
  const { t } = useT();
  const { lang } = usePrefs();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [interest, setInterest] = useState<Lead['interest']>('shares');
  const [budget, setBudget] = useState<string>('');
  const [time, setTime] = useState<string>('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = t('portalA.kyc.err.name');
    if (!isValidIntlPhone(phone)) e.phone = t('portalA.kyc.err.phone');
    if (email && !isValidEmail(email)) e.email = t('portalA.kyc.err.email');
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const res = createLead({
      name,
      phone,
      email: email || undefined,
      interest,
      budgetBand: budget || undefined,
      preferredTime: time || undefined,
      propertyId: property.id,
      source,
      utm: utmFromUrl(),
      message: message.trim() || undefined,
      lang,
    });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    toast.success(t('portalA.listing.lead.success'), t('portalA.listing.lead.successHint'));
    onDone?.(res.data);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t('portalA.listing.lead.name')} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" required />
        <Input label={t('auth.phone')} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} autoComplete="tel" placeholder="+8801XXXXXXXXX" required />
      </div>
      {!compact && (
        <>
          <Input label={t('auth.email')} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} optionalText={t('common.optional')} autoComplete="email" />
          <RadioGroup<Lead['interest']>
            label={t('portalA.listing.lead.interest')}
            variant="inline"
            value={interest}
            onChange={setInterest}
            options={[
              { value: 'shares', label: t('portalA.listing.lead.interestShares') },
              { value: 'whole_unit', label: t('portalA.listing.lead.interestUnit') },
              { value: 'both', label: t('portalA.listing.lead.interestBoth') },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t('portalA.listing.lead.budget')} value={budget} onChange={setBudget} placeholder={t('common.select')} optionalText={t('common.optional')} options={BUDGETS.map((b) => ({ value: b, label: t(`portalA.listing.lead.budgetBand.${b.replace(/[<+-]/g, (c) => ({ '<': 'lt', '+': 'plus', '-': '_' })[c] as string)}`) }))} />
            <Select label={t('portalA.listing.lead.preferredTime')} value={time} onChange={setTime} placeholder={t('common.select')} optionalText={t('common.optional')} options={TIMES.map((x) => ({ value: x, label: t(`portalA.listing.lead.time.${x}`) }))} />
          </div>
          <Textarea label={t('portalA.listing.lead.message')} value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500} showCount optionalText={t('common.optional')} />
        </>
      )}
      <Button type="submit" icon={<Send />} loading={loading} fullWidth>
        {compact ? t('portalA.listing.lead.getBrochure') : t('portalA.listing.lead.submit')}
      </Button>
      <p className="text-2xs text-text-3">{t('portalA.listing.lead.consent')}</p>
    </form>
  );
}
