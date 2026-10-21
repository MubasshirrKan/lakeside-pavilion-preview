import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Download, FileSignature, Home, Newspaper, Receipt, Wrench } from 'lucide-react';
import { owner, paperwork, PAYMENT_METHOD_INFO, purchaseProgress, type NewsItem, type PaymentMethod, type User } from '@/data';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { FileUpload, type UploadedFile } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PillNav } from '@/components/ui/PillNav';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Select } from '@/components/ui/Select';
import { Stepper, type StepperStep } from '@/components/ui/Stepper';
import { useT } from '@/i18n/useT';
import { resolveImage } from '@/portal/lib/images';
import { downloadText, useFmt, useResult } from '../shared/usePortal';
import type { ChargeRow, DocRow, UnitView } from './useOwner';

export const HANDOVER_TONE = { pending: 'neutral', scheduled: 'info', done: 'success' } as const;
export const CHARGE_TONE = { paid: 'success', due: 'info', overdue: 'danger', verifying: 'warn' } as const;

export function OwnerNav() {
  const { t } = useT();
  return (
    <PillNav
      aria-label={t('nav.owner')}
      size="sm"
      className="mb-4"
      items={[
        { value: 'units', label: t('nav.ownerUnits'), icon: <Home className="size-3.5" />, to: '/owner', end: true },
        { value: 'charges', label: t('nav.serviceCharges'), icon: <Receipt className="size-3.5" />, to: '/owner/service-charges' },
        { value: 'maintenance', label: t('nav.maintenance'), icon: <Wrench className="size-3.5" />, to: '/owner/maintenance' },
        { value: 'documents', label: t('nav.documents'), icon: <FileSignature className="size-3.5" />, to: '/owner/documents' },
      ]}
    />
  );
}

export function UnitCard({ view }: { view: UnitView }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const { unit, purchase, property } = view;
  const progress = purchase ? purchaseProgress(purchase) : undefined;
  const openReq = unit.maintenanceRequests.filter((r) => r.status !== 'closed').length;
  const nextCharge = view.charges.filter((c) => c.status !== 'paid').sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const img = resolveImage(property?.images[0], property?.name ?? unit.unitLabel);
  return (
    <Card as="article" padding="none" className="overflow-hidden">
      <div className="flex">
        <img src={img} alt="" className="hidden w-32 object-cover sm:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold">{unit.unitLabel}</h3>
              <p className="flex items-center gap-1 text-sm text-text-3">
                <Building2 className="size-3.5" aria-hidden />
                {property ? (lang === 'bn' && property.nameBn ? property.nameBn : property.name) : ''}
              </p>
            </div>
            <Badge tone={HANDOVER_TONE[unit.handoverStatus]} size="sm">
              {t('paperwork.handover')}: {t(`portalC.owner.handover.${unit.handoverStatus}`)}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {progress && (
              <div className="flex items-center gap-2">
                <ProgressRing value={progress.pct} size={40} strokeWidth={5} tone={progress.pct === 100 ? 'success' : 'brand'} aria-label={t('portalC.owner.paperworkProgress')} />
                <div className="leading-tight">
                  <p className="text-xs text-text-3">{t('portalC.owner.paperworkProgress')}</p>
                  <p className="font-medium">{t('portalC.owner.stepsDone', { done: fmt.number(progress.done), total: fmt.number(progress.total) })}</p>
                </div>
              </div>
            )}
            <div className="leading-tight">
              <p className="text-xs text-text-3">{t('portalC.owner.nextCharge')}</p>
              <p className="font-medium">{nextCharge ? `${fmt.money(nextCharge.amount)} · ${fmt.date(nextCharge.dueAt, 'short')}` : t('portalC.owner.noCharge')}</p>
            </div>
            <div className="leading-tight">
              <p className="text-xs text-text-3">{t('nav.maintenance')}</p>
              <p className="font-medium">{t('portalC.owner.openCount', { n: fmt.number(openReq) })}</p>
            </div>
          </div>
          <Link to={`/owner/units/${unit.id}`} className="inline-flex items-center gap-1 self-start text-sm font-medium">
            {t('portalC.owner.viewUnit')}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </Card>
  );
}

export function HandoverTimeline({ view }: { view: UnitView }) {
  const { t } = useT();
  const fmt = useFmt();
  const { unit, purchase } = view;
  const progress = purchase ? purchaseProgress(purchase) : undefined;
  const registered = purchase?.status === 'registered' || purchase?.status === 'handed_over';
  const done = unit.handoverStatus === 'done' || purchase?.status === 'handed_over';
  const scheduled = unit.handoverStatus === 'scheduled' || done;
  const steps: StepperStep[] = [
    { id: 'booked', title: t('portalC.owner.tlBooked'), description: purchase ? fmt.date(purchase.createdAt) : undefined, status: 'done' },
    { id: 'paperwork', title: t('portalC.owner.tlPaperwork'), description: progress ? t('portalC.owner.stepsDone', { done: fmt.number(progress.done), total: fmt.number(progress.total) }) : undefined, status: progress?.pct === 100 ? 'done' : registered ? 'done' : 'current' },
    { id: 'registered', title: t('portalC.owner.tlRegistered'), status: registered ? 'done' : progress?.pct === 100 ? 'current' : 'upcoming' },
    { id: 'scheduled', title: t('portalC.owner.tlScheduled'), status: done ? 'done' : scheduled ? 'current' : registered ? 'waiting' : 'upcoming' },
    { id: 'done', title: t('portalC.owner.tlDone'), description: purchase?.handoverAt ? fmt.date(purchase.handoverAt) : undefined, status: done ? 'done' : 'upcoming' },
  ];
  return <Stepper steps={steps} orientation="vertical" size="sm" />;
}

export function PropertyNews({ items }: { items: NewsItem[] }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <Newspaper className="size-4 text-brand" aria-hidden />
        {t('portalC.owner.propertyNews')}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-text-3">{t('portalC.owner.noNews')}</p>
      ) : (
        <ul className="mt-3 space-y-3" role="list">
          {items.map((n) => (
            <li key={n.id} className="flex gap-3">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.importance === 'high' ? 'bg-accent' : 'bg-line-strong'}`} aria-hidden />
              <div className="min-w-0">
                <p className="text-sm leading-snug">{lang === 'bn' && n.textBn ? n.textBn : n.text}</p>
                <p className="mt-0.5 text-xs text-text-3">
                  {t(`community.noticeFrom.${n.source}`)} · {fmt.relative(n.at)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---------- pay a service charge ----------

const METHODS = Object.keys(PAYMENT_METHOD_INFO) as PaymentMethod[];

export function PayChargeModal({ charge, user, onClose }: { charge: ChargeRow | null; user: User; onClose: () => void }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const run = useResult();
  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [reference, setReference] = useState('');
  const [slip, setSlip] = useState<UploadedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const info = PAYMENT_METHOD_INFO[method];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!charge) return;
    setBusy(true);
    const res = owner.payServiceCharge(user.id, charge.unit.id, charge.id, { method, reference: reference.trim() || undefined, slipDataUrl: slip[0]?.dataUrl });
    setBusy(false);
    if (run(res, t('portalC.owner.paySubmitted'))) {
      setReference('');
      setSlip([]);
      onClose();
    }
  };
  return (
    <Modal open={!!charge} onClose={onClose} title={t('portalC.owner.payTitle')} description={charge ? `${charge.unit.unitLabel} · ${charge.period} · ${fmt.money(charge.amount)}` : undefined} size="md">
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        <Select<PaymentMethod> label={t('payments.method')} value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: lang === 'bn' ? PAYMENT_METHOD_INFO[m].labelBn : PAYMENT_METHOD_INFO[m].label }))} />
        <p className="rounded-md bg-surface-2 p-3 text-xs text-text-2">{info.hint}</p>
        {info.needs !== 'slip' && <Input label={t('payments.reference')} value={reference} onChange={(e) => setReference(e.target.value)} required={info.needs === 'reference'} className="font-mono" />}
        {info.needs !== 'reference' && <FileUpload compact accept="image/*,.pdf" maxSize={450 * 1024} value={slip} onChange={setSlip} label={t('payments.slip')} capture="environment" />}
        <p className="text-xs text-text-3">{t('payments.awaitingHint')}</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={busy}>
            {t('payments.payNow')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- document vault ----------

function coverSheet(row: DocRow, fmtDate: string): string {
  const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] ?? c);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(row.title)}</title><style>body{font-family:system-ui,sans-serif;margin:40px;color:#0b1b1f}h1{font-size:20px}dl{display:grid;grid-template-columns:140px 1fr;gap:6px 12px;font-size:14px}dt{color:#667}</style></head><body><h1>Lakeside Pavilion</h1><h2>${esc(row.title)}</h2><dl><dt>Context</dt><dd>${esc(row.context)}</dd><dt>Status</dt><dd>${esc(row.status ?? 'published')}</dd><dt>Date</dt><dd>${esc(fmtDate)}</dd><dt>Reference</dt><dd>${esc(row.id)}</dd></dl></body></html>`;
}

export function downloadDoc(row: DocRow, fmtDate: string) {
  if (row.url && (row.url.startsWith('data:') || row.url.startsWith('blob:') || row.url.startsWith('http'))) {
    window.open(row.url, '_blank', 'noopener');
    return;
  }
  downloadText(`${row.title.replace(/[^\w.-]+/g, '-')}.html`, coverSheet(row, fmtDate));
}

export function SignModal({ row, user, onClose }: { row: DocRow | null; user: User; onClose: () => void }) {
  const { t } = useT();
  const run = useResult();
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const matches = name.trim().toLowerCase() === user.name.trim().toLowerCase();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!row?.purchaseId || !row.stepId) return;
    setBusy(true);
    const up = paperwork.signDocument({ userId: user.id, purchaseId: row.purchaseId, stepId: row.stepId, typedName: name.trim(), documentId: row.documentId ?? row.id, title: row.title });
    setBusy(false);
    if (run(up, t('portalC.owner.signed'))) {
      setName('');
      setAgree(false);
      onClose();
    }
  };
  return (
    <Modal open={!!row} onClose={onClose} title={t('portalC.owner.signTitle')} description={row?.title} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        <p className="text-sm text-text-2">{t('portalC.owner.signHint')}</p>
        <Input label={t('portalC.owner.typedName')} value={name} onChange={(e) => setName(e.target.value)} placeholder={user.name} required autoComplete="off" className="font-display text-lg italic" />
        <Checkbox label={t('portalC.owner.agree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={!matches || !agree} icon={<FileSignature />}>
            {t('portalC.owner.sign')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DownloadButton({ row }: { row: DocRow }) {
  const { t } = useT();
  const fmt = useFmt();
  return (
    <Button variant="secondary" size="xs" icon={<Download />} onClick={() => downloadDoc(row, fmt.dateTime(row.at))}>
      {t('common.download')}
    </Button>
  );
}
