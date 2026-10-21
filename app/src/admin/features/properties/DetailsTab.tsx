// Details tab: names, type, headline, description, location + travel times,
// amenities, area, floors, viewer unit and VR flag. Prices live in /admin/pricing.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { Button, Input, NumberField, Select, Switch, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { properties as propertiesApi, type Property, type PropertyType } from '@/data';
import { InfoBanner, Section, Stat, toDateInput, fromDateInput, useActor, useFmt, useRunAction } from '../sharedB';
import { PROPERTY_TYPES } from './PropertiesList';

type Form = {
  name: string;
  nameBn: string;
  type: PropertyType;
  headline: string;
  description: string;
  locationLabel: string;
  lat: number | null;
  lng: number | null;
  travelTimes: { to: string; minutes: number | null }[];
  amenities: string;
  areaSqft: number | null;
  floors: string;
  viewerUnit: string;
  vrAvailable: boolean;
  minShares: number | null;
  maxSharesPerInvestor: number | null;
  valuation: number | null;
  valuationDate: string;
};

function toForm(p: Property): Form {
  return {
    name: p.name,
    nameBn: p.nameBn ?? '',
    type: p.type,
    headline: p.headline,
    description: p.description,
    locationLabel: p.location.label,
    lat: p.location.lat,
    lng: p.location.lng,
    travelTimes: p.location.travelTimes.map((x) => ({ to: x.to, minutes: x.minutes })),
    amenities: p.amenities.join(', '),
    areaSqft: p.areaSqft,
    floors: p.floors ?? '',
    viewerUnit: p.viewer.unit,
    vrAvailable: p.viewer.vrAvailable,
    minShares: p.minShares,
    maxSharesPerInvestor: p.maxSharesPerInvestor,
    valuation: p.valuation,
    valuationDate: toDateInput(p.valuationDate),
  };
}

export function DetailsTab({ property, editable }: { property: Property; editable: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const { actorId } = useActor();
  const run = useRunAction();
  const [form, setForm] = useState<Form>(() => toForm(property));
  const [touched, setTouched] = useState(false);
  useEffect(() => setForm(toForm(property)), [property.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(toForm(property)), [form, property]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const invalid = !form.name.trim();

  const save = () => {
    setTouched(true);
    if (invalid) return;
    const patch: Parameters<typeof propertiesApi.updateProperty>[2] = {
      name: form.name.trim(),
      nameBn: form.nameBn.trim() || undefined,
      type: form.type,
      headline: form.headline.trim(),
      description: form.description.trim(),
      location: { label: form.locationLabel.trim(), lat: form.lat ?? property.location.lat, lng: form.lng ?? property.location.lng, travelTimes: form.travelTimes.filter((x) => x.to.trim()).map((x) => ({ to: x.to.trim(), minutes: Math.max(0, Math.round(x.minutes ?? 0)) })) },
      amenities: form.amenities.split(/[,\n]/).map((s) => s.trim()).filter(Boolean),
      areaSqft: Math.max(0, Math.round(form.areaSqft ?? 0)),
      floors: form.floors.trim() || undefined,
      viewer: { unit: form.viewerUnit.trim() || property.type, vrAvailable: form.vrAvailable },
      minShares: Math.max(1, Math.round(form.minShares ?? 1)),
      maxSharesPerInvestor: Math.max(1, Math.round(form.maxSharesPerInvestor ?? 1)),
      valuation: Math.max(0, Math.round(form.valuation ?? 0)),
      valuationDate: fromDateInput(form.valuationDate) ?? property.valuationDate,
    };
    run(propertiesApi.updateProperty(actorId, property.id, patch), { title: t('adminB.properties.saved') });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-6">
        <Section title={t('adminB.properties.sections.identity')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('adminB.properties.fields.name')} value={form.name} onChange={(e) => set('name', e.target.value)} disabled={!editable} required error={touched && invalid ? t('common.required') : undefined} />
            <Input label={t('adminB.properties.fields.nameBn')} value={form.nameBn} onChange={(e) => set('nameBn', e.target.value)} disabled={!editable} optionalText={t('common.optional')} />
            <Select label={t('adminB.properties.fields.type')} value={form.type} onChange={(v) => set('type', v as PropertyType)} disabled={!editable} options={PROPERTY_TYPES.map((v) => ({ value: v, label: t(`adminB.properties.types.${v}`) }))} />
            <Input label={t('adminB.properties.fields.floors')} value={form.floors} onChange={(e) => set('floors', e.target.value)} disabled={!editable} optionalText={t('common.optional')} placeholder="12–18" />
            <div className="sm:col-span-2">
              <Input label={t('adminB.properties.fields.headline')} value={form.headline} onChange={(e) => set('headline', e.target.value)} disabled={!editable} maxLength={140} />
            </div>
            <div className="sm:col-span-2">
              <Textarea label={t('adminB.properties.fields.description')} value={form.description} onChange={(e) => set('description', e.target.value)} disabled={!editable} rows={5} showCount maxLength={2000} />
            </div>
          </div>
        </Section>

        <Section title={t('adminB.properties.sections.location')}>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Input label={t('adminB.properties.fields.locationLabel')} value={form.locationLabel} onChange={(e) => set('locationLabel', e.target.value)} disabled={!editable} />
            </div>
            <NumberField label={t('adminB.properties.fields.lat')} value={form.lat} onChange={(v) => set('lat', v)} decimals disabled={!editable} />
            <NumberField label={t('adminB.properties.fields.lng')} value={form.lng} onChange={(v) => set('lng', v)} decimals disabled={!editable} />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-text">{t('adminB.properties.fields.travelTimes')}</p>
            {form.travelTimes.length === 0 && <p className="text-xs text-text-3">{t('adminB.properties.noTravelTimes')}</p>}
            {form.travelTimes.map((tt, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <Input aria-label={t('adminB.properties.fields.travelTo')} placeholder={t('adminB.properties.fields.travelTo')} value={tt.to} size="sm" disabled={!editable} wrapperClassName="min-w-40 flex-1" onChange={(e) => set('travelTimes', form.travelTimes.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} />
                <NumberField aria-label={t('adminB.properties.fields.travelMinutes')} value={tt.minutes} size="sm" min={0} suffix={t('common.minutes')} disabled={!editable} wrapperClassName="w-36" onChange={(v) => set('travelTimes', form.travelTimes.map((x, j) => (j === i ? { ...x, minutes: v } : x)))} />
                <Button size="sm" variant="ghost" iconOnly icon={<Trash2 />} aria-label={t('common.remove')} disabled={!editable} onClick={() => set('travelTimes', form.travelTimes.filter((_, j) => j !== i))} />
              </div>
            ))}
            <Button size="sm" variant="secondary" icon={<Plus />} className="self-start" disabled={!editable} onClick={() => set('travelTimes', [...form.travelTimes, { to: '', minutes: 15 }])}>
              {t('adminB.properties.addTravelTime')}
            </Button>
          </div>
        </Section>

        <Section title={t('adminB.properties.sections.specs')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Textarea label={t('adminB.properties.fields.amenities')} hint={t('adminB.properties.amenitiesHint')} value={form.amenities} onChange={(e) => set('amenities', e.target.value)} disabled={!editable} rows={3} />
            </div>
            <NumberField label={t('adminB.properties.fields.area')} value={form.areaSqft} onChange={(v) => set('areaSqft', v)} min={0} suffix="sqft" disabled={!editable} />
            <NumberField label={t('adminB.properties.fields.valuation')} value={form.valuation} onChange={(v) => set('valuation', v)} currency="BDT" min={0} disabled={!editable} />
            <Input type="date" label={t('adminB.properties.fields.valuationDate')} value={form.valuationDate} onChange={(e) => set('valuationDate', e.target.value)} disabled={!editable} />
            <NumberField label={t('adminB.properties.fields.minShares')} value={form.minShares} onChange={(v) => set('minShares', v)} min={1} disabled={!editable} />
            <NumberField label={t('adminB.properties.fields.maxShares')} value={form.maxSharesPerInvestor} onChange={(v) => set('maxSharesPerInvestor', v)} min={1} disabled={!editable} />
          </div>
        </Section>

        <Section title={t('adminB.properties.sections.viewer')} subtitle={t('adminB.properties.viewerHint')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('adminB.properties.fields.viewerUnit')} value={form.viewerUnit} onChange={(e) => set('viewerUnit', e.target.value)} disabled={!editable} placeholder="suite" />
            <div className="flex items-end pb-2">
              <Switch checked={form.vrAvailable} onChange={(v) => set('vrAvailable', v)} disabled={!editable} label={t('adminB.properties.fields.vr')} description={t('adminB.properties.vrHint')} />
            </div>
          </div>
        </Section>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Section title={t('adminB.properties.sections.pricing')} subtitle={t('adminB.properties.pricingHint')}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('adminB.properties.fields.sharePrice')} value={fmt.money(property.sharePrice)} />
            <Stat label={t('adminB.properties.fields.buyBackPrice')} value={fmt.money(property.buyBackPrice)} />
            <Stat label={t('adminB.properties.fields.totalShares')} value={fmt.num(property.totalShares)} />
            <Stat label={t('adminB.properties.fields.sharesAvailable')} value={fmt.num(property.sharesAvailable)} />
          </div>
          <Link to="/admin/pricing" className="text-xs">
            {t('adminB.properties.goPricing')}
          </Link>
        </Section>
        {!editable && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
        <div className="flex flex-wrap gap-2">
          <Button icon={<Save />} onClick={save} disabled={!editable || !dirty}>
            {t('common.save')}
          </Button>
          <Button variant="secondary" icon={<Undo2 />} onClick={() => setForm(toForm(property))} disabled={!dirty}>
            {t('common.reset')}
          </Button>
        </div>
        {dirty && <p className="text-xs text-warn">{t('adminB.shared.unsaved')}</p>}
      </div>
    </div>
  );
}
