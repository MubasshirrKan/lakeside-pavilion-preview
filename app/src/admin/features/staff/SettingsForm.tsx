// Platform settings: rates, thresholds, fees, engine, office contact, payment channels.

import { useEffect, useMemo, useState } from 'react';
import { Save, Settings as SettingsIcon, Undo2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Input, NumberField, Switch, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { PAYMENT_METHOD_INFO, PAYMENT_METHODS, admin as adminApi, useSettings, type OfficeSettings, type PaymentChannelSettings, type PaymentMethod, type PlatformSettings } from '@/data';
import { AuditTrail, InfoBanner, PageGate, Section, useActor, useFmt, useRunAction } from '../sharedB';

type Form = {
  usdRate: number | null;
  makerCheckerThreshold: number | null;
  orderFeePct: number | null;
  cashReportThreshold: number | null;
  fees: Record<keyof PlatformSettings['purchaseFees'], number | null>;
  engineEnabled: boolean;
  engineSpeed: number | null;
  leaderboardSize: number | null;
  contact: PlatformSettings['contact'];
  /** Payee details per channel (selectSettings() fills defaults for older snapshots). */
  channels: PaymentChannelSettings;
  office: OfficeSettings;
  note: string;
};

type Settings = ReturnType<typeof useSettings>;
const MFS: ('bkash' | 'nagad' | 'rocket' | 'upay')[] = ['bkash', 'nagad', 'rocket', 'upay'];

function toForm(st: Settings): Form {
  return {
    usdRate: st.usdRate,
    makerCheckerThreshold: st.makerCheckerThreshold,
    orderFeePct: st.orderFeePct,
    cashReportThreshold: st.cashReportThreshold,
    fees: { ...st.purchaseFees },
    engineEnabled: st.engine.enabled,
    engineSpeed: st.engine.speed,
    leaderboardSize: st.leaderboard.size,
    contact: { ...st.contact },
    channels: {
      bkash: { ...st.paymentChannels.bkash },
      nagad: { ...st.paymentChannels.nagad },
      rocket: { ...st.paymentChannels.rocket },
      upay: { ...st.paymentChannels.upay },
      bank: { ...st.paymentChannels.bank },
      bankRails: { ...st.paymentChannels.bankRails },
      payOrderPayee: st.paymentChannels.payOrderPayee,
      etaHours: { ...st.paymentChannels.etaHours },
    },
    office: { ...st.office, hours: { ...st.office.hours } },
    note: '',
  };
}

const FEE_KEYS: (keyof PlatformSettings['purchaseFees'])[] = ['stampDutyPct', 'registrationFeePct', 'localGovtTaxPct', 'gainTaxPct', 'rajukTransferPct', 'vatPct'];

export function SettingsForm() {
  const { t } = useT();
  const fmt = useFmt();
  // selectSettings(): payment channels + office filled with defaults for snapshots that predate them.
  const settings = useSettings();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('settings.manage');
  const [form, setForm] = useState<Form>(() => toForm(settings));
  useEffect(() => setForm(toForm(settings)), [settings]);
  const dirty = useMemo(() => JSON.stringify({ ...form, note: '' }) !== JSON.stringify(toForm(settings)), [form, settings]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v: number | null, fallback: number) => (v === null || !Number.isFinite(v) ? fallback : v);
  const setChannel = (m: (typeof MFS)[number], patch: Partial<PaymentChannelSettings['bkash']>) => setForm((f) => ({ ...f, channels: { ...f.channels, [m]: { ...f.channels[m], ...patch } } }));
  const setBank = (patch: Partial<PaymentChannelSettings['bank']>) => setForm((f) => ({ ...f, channels: { ...f.channels, bank: { ...f.channels.bank, ...patch } } }));
  const setOffice = (patch: Partial<OfficeSettings>) => setForm((f) => ({ ...f, office: { ...f.office, ...patch } }));

  const save = () => {
    const patch = {
      usdRate: Math.max(1, num(form.usdRate, settings.usdRate)),
      makerCheckerThreshold: Math.max(0, Math.round(num(form.makerCheckerThreshold, settings.makerCheckerThreshold))),
      orderFeePct: Math.max(0, num(form.orderFeePct, settings.orderFeePct)),
      cashReportThreshold: Math.max(0, Math.round(num(form.cashReportThreshold, settings.cashReportThreshold))),
      purchaseFees: Object.fromEntries(FEE_KEYS.map((k) => [k, Math.max(0, num(form.fees[k], settings.purchaseFees[k]))])) as PlatformSettings['purchaseFees'],
      engine: { enabled: form.engineEnabled, speed: Math.max(0.1, num(form.engineSpeed, settings.engine.speed)) },
      leaderboard: { size: Math.max(5, Math.round(num(form.leaderboardSize, settings.leaderboard.size))) },
      contact: { phone: form.contact.phone.trim(), whatsapp: form.contact.whatsapp.trim(), email: form.contact.email.trim(), officeAddress: form.contact.officeAddress.trim() },
      paymentChannels: {
        ...form.channels,
        payOrderPayee: form.channels.payOrderPayee.trim(),
        etaHours: Object.fromEntries(PAYMENT_METHODS.map((m) => [m, Math.max(0, num(form.channels.etaHours[m] ?? null, settings.paymentChannels.etaHours[m]))])) as Record<PaymentMethod, number>,
      },
      office: { ...form.office, name: form.office.name.trim(), address: form.office.address.trim(), mapsUrl: form.office.mapsUrl?.trim() || undefined },
    };
    run(adminApi.updateSettings(actorId, patch, form.note.trim() || undefined), { title: t('adminB.settings.saved') });
  };

  const totalFee = FEE_KEYS.filter((k) => k !== 'gainTaxPct' && k !== 'vatPct').reduce((a, k) => a + num(form.fees[k], 0), 0);

  return (
    <PageGate permission="settings.manage" title={t('admin.settings')}>
      <PageHeader title={t('admin.settings')} subtitle={t('adminB.settings.subtitle')} />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <Section title={t('adminB.settings.money')} icon={<SettingsIcon className="size-4" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField label={t('adminB.settings.usdRate')} hint={t('adminB.settings.usdRateHint')} value={form.usdRate} onChange={(v) => set('usdRate', v)} decimals min={1} disabled={!manage} suffix="৳ / $" />
              <NumberField label={t('adminB.settings.orderFee')} value={form.orderFeePct} onChange={(v) => set('orderFeePct', v)} decimals min={0} max={10} disabled={!manage} suffix="%" />
              <NumberField label={t('adminB.settings.makerChecker')} hint={t('adminB.settings.makerCheckerHint')} value={form.makerCheckerThreshold} onChange={(v) => set('makerCheckerThreshold', v)} currency="BDT" min={0} disabled={!manage} />
              <NumberField label={t('adminB.settings.cashReport')} hint={t('adminB.settings.cashReportHint')} value={form.cashReportThreshold} onChange={(v) => set('cashReportThreshold', v)} currency="BDT" min={0} disabled={!manage} />
            </div>
          </Section>
          <Section title={t('adminB.settings.fees')} subtitle={t('adminB.settings.feesHint')}>
            <div className="grid gap-4 sm:grid-cols-3">
              {FEE_KEYS.map((k) => (
                <NumberField key={k} label={t(`adminB.settings.feeKeys.${k}`)} value={form.fees[k]} onChange={(v) => setForm((f) => ({ ...f, fees: { ...f.fees, [k]: v } }))} decimals min={0} max={25} disabled={!manage} suffix="%" />
              ))}
            </div>
            <p className="text-xs text-text-2">{t('adminB.settings.feeTotal', { pct: fmt.pct(totalFee, 1) })}</p>
          </Section>
          <Section title={t('adminB.settings.contact')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('adminB.settings.phone')} value={form.contact.phone} onChange={(e) => set('contact', { ...form.contact, phone: e.target.value })} disabled={!manage} />
              <Input label="WhatsApp" value={form.contact.whatsapp} onChange={(e) => set('contact', { ...form.contact, whatsapp: e.target.value })} disabled={!manage} />
              <Input label={t('adminB.settings.email')} type="email" value={form.contact.email} onChange={(e) => set('contact', { ...form.contact, email: e.target.value })} disabled={!manage} />
              <div className="sm:col-span-2">
                <Textarea label={t('adminB.settings.office')} rows={2} value={form.contact.officeAddress} onChange={(e) => set('contact', { ...form.contact, officeAddress: e.target.value })} disabled={!manage} />
              </div>
            </div>
          </Section>
          <Section title={t('adminB.settings.engine')} subtitle={t('adminB.settings.engineHint')}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Switch checked={form.engineEnabled} onChange={(v) => set('engineEnabled', v)} disabled={!manage} label={t('adminB.settings.engineEnabled')} />
              <NumberField label={t('adminB.settings.engineSpeed')} value={form.engineSpeed} onChange={(v) => set('engineSpeed', v)} decimals min={0.1} max={10} step={0.5} stepper disabled={!manage} />
              <NumberField label={t('adminB.leaderboard.size')} value={form.leaderboardSize} onChange={(v) => set('leaderboardSize', v)} min={5} max={200} stepper disabled={!manage} />
            </div>
          </Section>
          <Section title={t('adminB.settings.paymentChannels')} subtitle={t('adminB.settings.paymentChannelsHint')}>
            <div className="grid gap-4 sm:grid-cols-2">
              {MFS.map((m) => (
                <div key={m} className="rounded-lg border border-line p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-sm font-medium text-text">{PAYMENT_METHOD_INFO[m].label}</span>
                    {form.channels[m].maxPerTxn && <Badge tone="warn" size="sm">{t('adminB.settings.maxPerTxn', { value: fmt.bdt(form.channels[m].maxPerTxn) })}</Badge>}
                  </div>
                  <div className="grid gap-2">
                    <Input label={t('adminB.settings.mfsLabel')} value={form.channels[m].accountLabel} onChange={(e) => setChannel(m, { accountLabel: e.target.value })} disabled={!manage} />
                    <Input label={t('adminB.settings.mfsNumber')} value={form.channels[m].number} onChange={(e) => setChannel(m, { number: e.target.value })} disabled={!manage} inputMode="tel" />
                    <Input label={t('adminB.settings.mfsUssd')} value={form.channels[m].ussd ?? ''} onChange={(e) => setChannel(m, { ussd: e.target.value || undefined })} disabled={!manage} optionalText={t('common.optional')} />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-line p-3">
              <p className="mb-2 text-sm font-medium text-text">{t('adminB.settings.bankAccount')}</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <Input label={t('adminB.settings.accountName')} value={form.channels.bank.accountName} onChange={(e) => setBank({ accountName: e.target.value })} disabled={!manage} />
                <Input label={t('adminB.settings.accountNumber')} value={form.channels.bank.accountNumber} onChange={(e) => setBank({ accountNumber: e.target.value })} disabled={!manage} />
                <Input label={t('adminB.settings.bankName')} value={form.channels.bank.bankName} onChange={(e) => setBank({ bankName: e.target.value })} disabled={!manage} />
                <Input label={t('adminB.settings.branch')} value={form.channels.bank.branch} onChange={(e) => setBank({ branch: e.target.value })} disabled={!manage} />
                <Input label={t('adminB.settings.routing')} value={form.channels.bank.routingNumber} onChange={(e) => setBank({ routingNumber: e.target.value })} disabled={!manage} />
                <Input label={t('adminB.settings.swift')} value={form.channels.bank.swift ?? ''} onChange={(e) => setBank({ swift: e.target.value || undefined })} disabled={!manage} optionalText={t('common.optional')} />
              </div>
              <div className="mt-2">
                <Input label={t('adminB.settings.payOrderPayee')} value={form.channels.payOrderPayee} onChange={(e) => setForm((f) => ({ ...f, channels: { ...f.channels, payOrderPayee: e.target.value } }))} disabled={!manage} />
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-text">{t('adminB.settings.etaHours')}</p>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {PAYMENT_METHODS.map((m) => {
                  const info = PAYMENT_METHOD_INFO[m];
                  return (
                    <li key={m} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                      <span className="w-36 font-medium text-text">{info.label}</span>
                      <Badge tone="neutral" size="sm" variant="outline">{info.group}</Badge>
                      <Badge tone="info" size="sm" variant="outline">{t(`adminB.settings.needs.${info.needs}`)}</Badge>
                      <span className="hidden flex-1 text-xs text-text-3 md:block">{info.hint}</span>
                      <div className="w-28">
                        <NumberField aria-label={`${info.label} ${t('adminB.settings.etaHours')}`} value={form.channels.etaHours[m] ?? null} onChange={(v) => setForm((f) => ({ ...f, channels: { ...f.channels, etaHours: { ...f.channels.etaHours, [m]: v ?? 0 } } }))} min={0} max={240} disabled={!manage} suffix="h" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Section>
          <Section title={t('adminB.settings.officeSection')} subtitle={t('adminB.settings.officeHint')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('adminB.settings.officeName')} value={form.office.name} onChange={(e) => setOffice({ name: e.target.value })} disabled={!manage} />
              <Input label={t('adminB.settings.officeDays')} value={form.office.hours.days} onChange={(e) => setOffice({ hours: { ...form.office.hours, days: e.target.value } })} disabled={!manage} />
              <Input label={t('adminB.settings.officeOpen')} type="time" value={form.office.hours.open} onChange={(e) => setOffice({ hours: { ...form.office.hours, open: e.target.value } })} disabled={!manage} />
              <Input label={t('adminB.settings.officeClose')} type="time" value={form.office.hours.close} onChange={(e) => setOffice({ hours: { ...form.office.hours, close: e.target.value } })} disabled={!manage} />
              <Input label={t('adminB.settings.phone')} value={form.office.phone} onChange={(e) => setOffice({ phone: e.target.value })} disabled={!manage} />
              <Input label="WhatsApp" value={form.office.whatsapp} onChange={(e) => setOffice({ whatsapp: e.target.value })} disabled={!manage} />
              <Input label={t('adminB.settings.email')} type="email" value={form.office.email} onChange={(e) => setOffice({ email: e.target.value })} disabled={!manage} />
              <Input label={t('adminB.settings.mapsUrl')} value={form.office.mapsUrl ?? ''} onChange={(e) => setOffice({ mapsUrl: e.target.value || undefined })} disabled={!manage} optionalText={t('common.optional')} />
              <div className="sm:col-span-2">
                <Textarea label={t('adminB.settings.officeAddress')} rows={2} value={form.office.address} onChange={(e) => setOffice({ address: e.target.value })} disabled={!manage} />
              </div>
            </div>
          </Section>
        </div>
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Section title={t('adminB.settings.publish')}>
            <Textarea label={t('adminB.settings.changeNote')} rows={3} value={form.note} onChange={(e) => set('note', e.target.value)} disabled={!manage} optionalText={t('common.optional')} />
            <div className="flex flex-wrap gap-2">
              <Button icon={<Save />} disabled={!manage || !dirty} onClick={save}>{t('common.save')}</Button>
              <Button variant="secondary" icon={<Undo2 />} disabled={!dirty} onClick={() => setForm(toForm(settings))}>{t('common.reset')}</Button>
            </div>
            {dirty && <p className="text-xs text-warn">{t('adminB.shared.unsaved')}</p>}
            <p className="text-xs text-text-3">{t('adminB.settings.auditNote')}</p>
          </Section>
          <AuditTrail targetType="settings" initial={8} compact />
        </div>
      </div>
    </PageGate>
  );
}
