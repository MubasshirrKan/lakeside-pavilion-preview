import { useState } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { leads, selectSettings, usePlatform, useProperties, type Lead } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useT } from '@/i18n/useT';
import { mapImage } from '@/portal/lib/images';
import { SupportNav } from '@/portal/features/support/SupportNav';
import { usePortalUser, useResult } from '@/portal/features/shared/usePortal';

export default function ContactPage() {
  const { t, lang } = useT();
  const state = usePlatform();
  const user = usePortalUser();
  const properties = useProperties();
  const run = useResult();
  const settings = selectSettings(state);
  const contact = { ...settings.contact, phone: settings.office.phone || settings.contact.phone, whatsapp: settings.office.whatsapp || settings.contact.whatsapp };
  const office = settings.office;
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [interest, setInterest] = useState<Lead['interest']>('shares');
  const [propertyId, setPropertyId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const waNumber = contact.whatsapp.replace(/[^\d]/g, '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = leads.createLead({ name, phone, email: email || undefined, interest, propertyId: propertyId || undefined, message: message.trim() || undefined, source: 'manual', lang });
    setBusy(false);
    if (run(res, t('portalC.contact.sent'))) setMessage('');
  };

  const rows = [
    { icon: MapPin, label: t('portalC.contact.office'), value: `${office.name}, ${office.address}`, href: office.mapsUrl },
    { icon: Phone, label: t('auth.phone'), value: contact.phone, href: `tel:${contact.phone}` },
    { icon: MessageCircle, label: 'WhatsApp', value: contact.whatsapp, href: `https://wa.me/${waNumber}?text=${encodeURIComponent(t('portalC.contact.waText'))}` },
    { icon: Mail, label: t('auth.email'), value: contact.email, href: `mailto:${contact.email}` },
    { icon: Clock, label: t('portalC.contact.hours'), value: `${office.hours.days}, ${office.hours.open}–${office.hours.close}`, href: undefined },
  ];

  return (
    <>
      <PageHeader title={t('nav.contact')} subtitle={t('portalC.contact.subtitle')}>
        <SupportNav />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card as="section">
            <h2 className="font-display text-base font-semibold">{t('portalC.contact.reachUs')}</h2>
            <ul className="mt-3 space-y-3" role="list">
              {rows.map((r) => (
                <li key={r.label} className="flex items-start gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                    <r.icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-text-3">{r.label}</p>
                    {r.href ? (
                      <a href={r.href} target={r.href.startsWith('http') ? '_blank' : undefined} rel="noopener" className="break-words text-sm font-medium">
                        {r.value}
                      </a>
                    ) : (
                      <p className="break-words text-sm font-medium text-text">{r.value}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <a href={`https://wa.me/${waNumber}?text=${encodeURIComponent(t('portalC.contact.waText'))}`} target="_blank" rel="noopener" className="mt-4 inline-block">
              <Button variant="accent" icon={<MessageCircle />}>
                {t('portalC.contact.chatWhatsapp')}
              </Button>
            </a>
          </Card>
          <Card padding="none" className="overflow-hidden">
            <div className="relative aspect-[16/9] bg-surface-2">
              <img src={mapImage()} alt={t('portalC.contact.mapAlt')} className="size-full object-cover opacity-90" />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-surface/90 px-4 py-2 text-xs text-text-2 backdrop-blur">
                <MapPin className="size-3.5 text-accent" aria-hidden />
                {t('portalC.contact.mapCaption')}
              </div>
            </div>
          </Card>
        </div>

        <Card as="section">
          <h2 className="font-display text-base font-semibold">{t('portalC.contact.formTitle')}</h2>
          <p className="mt-1 text-sm text-text-3">{t('portalC.contact.formHint')}</p>
          <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input label={t('portalC.settings.fullName')} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
            <Input label={t('auth.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" inputMode="tel" />
            <Input label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} optionalText={t('common.optional')} autoComplete="email" wrapperClassName="sm:col-span-2" />
            <Select<Lead['interest']> label={t('portalC.contact.interest')} value={interest} onChange={setInterest} options={[{ value: 'shares', label: t('portalC.contact.interestShares') }, { value: 'whole_unit', label: t('portalC.contact.interestUnit') }, { value: 'both', label: t('portalC.contact.interestBoth') }]} />
            <Select label={t('portalC.notices.filterProperty')} value={propertyId} onChange={setPropertyId} placeholder={t('common.optional')} options={properties.map((p) => ({ value: p.id, label: lang === 'bn' && p.nameBn ? p.nameBn : p.name }))} />
            <Textarea label={t('portalC.support.message')} value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={1000} wrapperClassName="sm:col-span-2" />
            <Button type="submit" loading={busy} icon={<Send />} className="sm:col-span-2">
              {t('portalC.contact.send')}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
