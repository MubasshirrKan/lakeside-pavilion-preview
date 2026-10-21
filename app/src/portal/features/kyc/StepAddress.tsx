import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import type { Address } from '@/data/types';
import { saveKycStep } from '@/portal/lib/dataAdapter';
import { BD_DIVISIONS, COUNTRIES, districtsOf, upazilasOf } from '@/portal/lib/bdGeo';
import { StepShell, type StepProps } from './StepShell';

type Mode = 'bd' | 'intl';

export function StepAddress({ user, onNext, onBack }: StepProps) {
  const { t, lang } = useT();
  const toast = useToast();
  const a = user.kyc.address;
  const [mode, setMode] = useState<Mode>(a ? (a.country === 'BD' ? 'bd' : 'intl') : user.isNrb ? 'intl' : 'bd');
  const [line1, setLine1] = useState(a?.line1 ?? '');
  const [division, setDivision] = useState(a?.country === 'BD' ? a.division : '');
  const [district, setDistrict] = useState(a?.country === 'BD' ? a.district : '');
  const [upazila, setUpazila] = useState(a?.country === 'BD' ? a.upazila : '');
  const [postcode, setPostcode] = useState(a?.postcode ?? '');
  const [city, setCity] = useState(a && a.country !== 'BD' ? a.district : '');
  const [region, setRegion] = useState(a && a.country !== 'BD' ? a.division : '');
  const [country, setCountry] = useState(a && a.country !== 'BD' ? a.country : user.country !== 'BD' ? user.country : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = () => {
    const e: Record<string, string> = {};
    if (line1.trim().length < 5) e.line1 = t('portalA.kyc.err.addressLine');
    let address: Address;
    if (mode === 'bd') {
      if (!division) e.division = t('portalA.kyc.err.required');
      if (!district) e.district = t('portalA.kyc.err.required');
      if (!upazila) e.upazila = t('portalA.kyc.err.required');
      if (postcode && !/^\d{4}$/.test(postcode)) e.postcode = t('portalA.kyc.err.postcode');
      address = { line1: line1.trim(), division, district, upazila, postcode: postcode || undefined, country: 'BD' };
    } else {
      if (!city.trim()) e.city = t('portalA.kyc.err.required');
      if (!country) e.country = t('portalA.kyc.err.required');
      address = { line1: line1.trim(), division: region.trim(), district: city.trim(), upazila: '', postcode: postcode || undefined, country };
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const res = saveKycStep(user.id, { address });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  const divisionOptions = BD_DIVISIONS.map((d) => ({ value: d.name, label: lang === 'bn' ? d.nameBn : d.name }));
  const districtOptions = districtsOf(division).map((d) => ({ value: d.name, label: lang === 'bn' ? d.nameBn : d.name }));
  const upazilaOptions = upazilasOf(division, district).map((u) => ({ value: u, label: u }));

  return (
    <StepShell title={t('portalA.kyc.address.title')} description={t('portalA.kyc.address.desc')} onBack={onBack} onSubmit={submit} loading={loading}>
      {(user.isNrb || user.country !== 'BD') && (
        <Tabs<Mode>
          variant="segmented"
          fullWidth
          items={[
            { value: 'bd', label: t('portalA.kyc.address.inBangladesh') },
            { value: 'intl', label: t('portalA.kyc.address.international') },
          ]}
          value={mode}
          onChange={setMode}
          aria-label={t('portalA.kyc.address.title')}
        />
      )}
      <Input label={t('portalA.kyc.address.line1')} value={line1} onChange={(e) => setLine1(e.target.value)} error={errors.line1} autoComplete="address-line1" placeholder={t('portalA.kyc.address.line1Placeholder')} required />
      {mode === 'bd' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label={t('kyc.division')}
              value={division}
              onChange={(v) => {
                setDivision(v);
                setDistrict('');
                setUpazila('');
              }}
              options={divisionOptions}
              placeholder={t('common.select')}
              error={errors.division}
              required
            />
            <Select
              label={t('kyc.district')}
              value={district}
              onChange={(v) => {
                setDistrict(v);
                setUpazila('');
              }}
              options={districtOptions}
              placeholder={t('common.select')}
              disabled={!division}
              error={errors.district}
              required
            />
            <Select label={t('kyc.upazila')} value={upazila} onChange={setUpazila} options={upazilaOptions} placeholder={t('common.select')} disabled={!district} error={errors.upazila} required />
          </div>
          <Input label={t('kyc.postcode')} inputMode="numeric" value={postcode} onChange={(e) => setPostcode(e.target.value.replace(/\D/g, '').slice(0, 4))} error={errors.postcode} optionalText={t('common.optional')} wrapperClassName="sm:max-w-[200px]" />
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('portalA.kyc.address.city')} value={city} onChange={(e) => setCity(e.target.value)} error={errors.city} autoComplete="address-level2" required />
            <Input label={t('portalA.kyc.address.region')} value={region} onChange={(e) => setRegion(e.target.value)} autoComplete="address-level1" optionalText={t('common.optional')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('kyc.postcode')} value={postcode} onChange={(e) => setPostcode(e.target.value.slice(0, 12))} autoComplete="postal-code" optionalText={t('common.optional')} />
            <Select label={t('portalA.kyc.address.country')} value={country} onChange={setCountry} options={COUNTRIES.filter((c) => c.code !== 'BD').map((c) => ({ value: c.code, label: c.name }))} placeholder={t('common.select')} error={errors.country} required />
          </div>
        </>
      )}
      <p className="text-xs text-text-3">{t('portalA.kyc.address.proofHint')}</p>
    </StepShell>
  );
}
