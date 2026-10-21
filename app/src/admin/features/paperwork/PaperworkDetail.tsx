// Paperwork detail: the 10-step tracker from the office side, instalments,
// owner-side items (handover, service charges, maintenance) and templates.

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronDown, ChevronUp, FileText, Receipt, Save, Upload, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, DocumentViewer, EmptyState, FileUpload, Input, NumberField, ProgressRing, Select, Stepper, Textarea, Table, type Column, type StepperStep, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { PAPERWORK_TEMPLATE, PAYMENT_METHOD_INFO, PAYMENT_METHODS, owner as ownerApi, paperwork as paperworkApi, purchaseProgress, purchases as purchasesApi, usePlatform, type ID, type KycDocument, type OwnedUnit, type PaperworkStep, type PaymentMethod, type PermanentPurchase, type StepStatus } from '@/data';
import { AuditTrail, InfoBanner, NoteModal, PageGate, RoleGate, Row, DetailList, Section, Stat, StatusChip, displayName, fromDateInput, isOverdue, toDateInput, useActor, useFmt, useRunAction, useStaffList, propertyLabel } from '../sharedB';

const STEP_STATUSES: StepStatus[] = ['not_started', 'in_progress', 'awaiting_buyer', 'awaiting_admin', 'done', 'blocked'];
const PURCHASE_STATUSES: PermanentPurchase['status'][] = ['booked', 'in_progress', 'registered', 'handed_over', 'cancelled'];

function stepperStatus(st: PaperworkStep, isCurrent: boolean): StepperStep['status'] {
  if (st.status === 'done') return 'done';
  if (st.status === 'blocked') return 'blocked';
  if (st.status === 'awaiting_buyer' || st.status === 'awaiting_admin') return 'waiting';
  if (isCurrent || st.status === 'in_progress') return 'current';
  return 'upcoming';
}

export function PaperworkDetail() {
  const { purchaseId } = useParams<{ purchaseId: string }>();
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const purchase = purchaseId ? s.purchases[purchaseId] : undefined;
  const [stepId, setStepId] = useState<ID | null>(null);
  const [pendingStatus, setPendingStatus] = useState<PermanentPurchase['status'] | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => {
    if (purchase && !stepId) setStepId(purchaseProgress(purchase).current?.id ?? purchase.steps[0]?.id ?? null);
  }, [purchase, stepId]);

  const unit = useMemo(() => (purchase ? Object.values(s.ownedUnits).find((u) => u.purchaseId === purchase.id) : undefined), [s.ownedUnits, purchase]);

  if (!purchase) {
    return (
      <PageGate permission={['paperwork.manage', 'owner.manage']} title={t('admin.paperwork')}>
        <PageHeader title={t('admin.paperwork')} breadcrumbs={[{ label: t('admin.paperwork'), to: '/admin/paperwork' }, { label: purchaseId ?? '' }]} />
        <EmptyState title={t('adminB.paperwork.notFound')} action={<Link to="/admin/paperwork"><Button variant="secondary">{t('common.back')}</Button></Link>} />
      </PageGate>
    );
  }

  const buyer = s.users[purchase.userId];
  const property = s.properties[purchase.propertyId];
  const prog = purchaseProgress(purchase);
  const overdue = purchase.steps.filter((st) => isOverdue(st.dueAt, st.status === 'done')).length;
  const selected = purchase.steps.find((st) => st.id === stepId) ?? purchase.steps[0];
  const manage = can('paperwork.manage');

  const steps: StepperStep[] = purchase.steps.map((st) => ({
    id: st.id,
    title: lang === 'bn' && st.titleBn ? st.titleBn : st.title,
    description: (
      <span className="flex flex-wrap items-center gap-1">
        <StatusChip status={st.status} size="sm" />
        {isOverdue(st.dueAt, st.status === 'done') && (
          <Badge tone="danger" size="sm">
            {t('adminB.paperwork.overdue')}
          </Badge>
        )}
      </span>
    ),
    status: stepperStatus(st, prog.current?.id === st.id),
    meta: st.dueAt ? fmt.date(st.dueAt, 'short') : undefined,
  }));

  return (
    <PageGate permission={['paperwork.manage', 'owner.manage']} title={t('admin.paperwork')}>
      <PageHeader
        title={purchase.unitLabel}
        breadcrumbs={[{ label: t('admin.paperwork'), to: '/admin/paperwork' }, { label: purchase.unitLabel }]}
        meta={<StatusChip status={purchase.status} />}
        subtitle={`${displayName(buyer, lang)} · ${propertyLabel(property, lang)} · ${fmt.money(purchase.price)}`}
        actions={
          <RoleGate permission="paperwork.manage" mode="hide">
            <Select size="sm" aria-label={t('adminB.paperwork.purchaseStatus')} value={purchase.status} onChange={(v) => setPendingStatus(v as PermanentPurchase['status'])} options={PURCHASE_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))} />
          </RoleGate>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3 sm:col-span-2 lg:col-span-1">
          <ProgressRing value={prog.pct} size={56} strokeWidth={6} showValue tone={prog.pct === 100 ? 'success' : 'brand'} />
          <div className="text-xs text-text-2">{t('adminB.paperwork.stepsDone', { done: fmt.num(prog.done), total: fmt.num(prog.total) })}</div>
        </div>
        <Stat label={t('adminB.paperwork.col.paid')} value={fmt.money(purchase.paidToDate, { short: true })} hint={t('common.of') + ' ' + fmt.money(purchase.price, { short: true })} />
        <Stat label={t('adminB.paperwork.kpi.overdue')} value={fmt.num(overdue)} />
        <Stat label={t('adminB.paperwork.booked')} value={fmt.date(purchase.createdAt)} />
        <Stat label={t('paperwork.handover')} value={purchase.handoverAt ? fmt.date(purchase.handoverAt) : '—'} />
      </div>

      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Section title={t('paperwork.tracker')} padding="sm" className="lg:sticky lg:top-20 lg:self-start">
          <Stepper steps={steps} orientation="vertical" size="sm" showCounter={false} onStepClick={(st) => setStepId(st.id)} />
        </Section>
        <div className="flex flex-col gap-6">
          {selected && <StepPanel key={selected.id} purchase={purchase} step={selected} manage={manage} />}
          <Installments purchase={purchase} />
          {unit && <OwnerPanel unit={unit} />}
          <Section
            title={t('adminB.paperwork.templates')}
            subtitle={t('adminB.paperwork.templatesHint')}
            actions={
              <Button size="sm" variant="ghost" iconRight={showTemplates ? <ChevronUp /> : <ChevronDown />} onClick={() => setShowTemplates((x) => !x)}>
                {showTemplates ? t('common.showLess') : t('common.showMore')}
              </Button>
            }
          >
            {showTemplates && (
              <ol className="divide-y divide-line">
                {PAPERWORK_TEMPLATE.map((tpl, i) => (
                  <li key={tpl.title} className="flex flex-col gap-1 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral" size="sm" className="tabular">
                        {fmt.num(i + 1)}
                      </Badge>
                      <span className="text-sm font-medium text-text">{lang === 'bn' ? tpl.titleBn : tpl.title}</span>
                      <Badge tone="info" size="sm" variant="outline">
                        {t(`paperwork.actor.${tpl.actor}`)}
                      </Badge>
                      {tpl.feeFixed !== undefined && (
                        <Badge tone="gold" size="sm">
                          {fmt.money(tpl.feeFixed)}
                        </Badge>
                      )}
                      {tpl.feePct !== undefined && (
                        <Badge tone="gold" size="sm">
                          {fmt.pct(tpl.feePct, 1)}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-text-2">{tpl.description}</p>
                    <p className="text-2xs text-text-3">
                      {t('paperwork.requiredDocs')}: {tpl.requiredDocuments.join(' · ')}
                    </p>
                    {tpl.feeNote && <p className="text-2xs text-text-3">{tpl.feeNote}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Section>
          <AuditTrail targetType="purchase" targetId={purchase.id} initial={8} compact />
        </div>
      </div>

      <NoteModal
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        required={pendingStatus === 'cancelled'}
        danger={pendingStatus === 'cancelled'}
        title={t('adminB.paperwork.setPurchaseStatus', { status: pendingStatus ? t(`status.${pendingStatus}`) : '' })}
        description={t('adminB.paperwork.setPurchaseStatusHint')}
        onConfirm={(note) => {
          if (!pendingStatus) return;
          const res = run(purchasesApi.setPurchaseStatus(actorId, purchase.id, pendingStatus, note || undefined), { title: t('adminB.paperwork.purchaseUpdated') });
          if (res) setPendingStatus(null);
        }}
      />
    </PageGate>
  );
}

// ---------- step panel ----------

function StepPanel({ purchase, step, manage }: { purchase: PermanentPurchase; step: PaperworkStep; manage: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const staff = useStaffList();
  const { actorId } = useActor();
  const run = useRunAction();
  const [status, setStatus] = useState<StepStatus>(step.status);
  const [statusNote, setStatusNote] = useState('');
  const [due, setDue] = useState(toDateInput(step.dueAt));
  const [fee, setFee] = useState<number | null>(step.fee ?? null);
  const [feeNote, setFeeNote] = useState(step.feeNote ?? '');
  const [note, setNote] = useState('');
  const [upload, setUpload] = useState<UploadedFile | null>(null);
  const [rejectId, setRejectId] = useState<ID | null>(null);
  const [preview, setPreview] = useState<KycDocument | null>(null);

  const statusDirty = status !== step.status;
  const needsNote = (status === 'blocked' || (status === 'done' && purchase.steps.findIndex((x) => x.id === step.id) > 0 && purchase.steps[purchase.steps.findIndex((x) => x.id === step.id) - 1].status !== 'done')) && !statusNote.trim();

  return (
    <Section
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="tabular text-text-3">{fmt.num(step.order)}.</span>
          {lang === 'bn' && step.titleBn ? step.titleBn : step.title}
          <StatusChip status={step.status} size="sm" />
        </span>
      }
      subtitle={step.description}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="info" size="sm" variant="outline">
          {t(`paperwork.actor.${step.actor}`)}
        </Badge>
        {step.completedAt && (
          <Badge tone="success" size="sm">
            {t('adminB.paperwork.completedOn', { date: fmt.date(step.completedAt) })}
          </Badge>
        )}
        {isOverdue(step.dueAt, step.status === 'done') && (
          <Badge tone="danger" size="sm">
            {t('adminB.paperwork.overdueSince', { date: fmt.date(step.dueAt) })}
          </Badge>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        {step.requiredDocuments.map((d) => (
          <Badge key={d} tone="neutral" size="sm" variant="outline" icon={<FileText />}>
            {d}
          </Badge>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-lg border border-line p-3">
          <Select label={t('adminB.paperwork.stepStatus')} value={status} disabled={!manage} onChange={(v) => setStatus(v as StepStatus)} options={STEP_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))} />
          <Textarea label={t('adminB.shared.note')} rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} disabled={!manage} optionalText={needsNote ? undefined : t('common.optional')} error={statusDirty && needsNote ? t('adminB.paperwork.statusNoteRequired') : undefined} />
          <Button size="sm" icon={<Save />} disabled={!manage || !statusDirty || needsNote} onClick={() => {
            const res = run(paperworkApi.updateStepStatus(actorId, purchase.id, step.id, status, statusNote.trim() || undefined), { title: t('adminB.paperwork.stepUpdated') });
            if (res) setStatusNote('');
          }}>
            {t('adminB.paperwork.applyStatus')}
          </Button>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-line p-3">
          <Select label={t('paperwork.assignee')} value={step.assigneeId ?? ''} disabled={!manage} placeholder={t('adminB.paperwork.unassigned')} onChange={(v) => run(paperworkApi.assignStep(actorId, purchase.id, step.id, v || undefined), { title: t('adminB.paperwork.assigned') })} options={staff.map((u) => ({ value: u.id, label: `${displayName(u, lang)} · ${t(`admin.roles.${u.adminRole ?? 'support'}`)}` }))} />
          <div className="flex items-end gap-2">
            <Input type="date" label={t('paperwork.dueAt')} value={due} onChange={(e) => setDue(e.target.value)} disabled={!manage} wrapperClassName="flex-1" />
            <Button size="md" variant="secondary" disabled={!manage || due === toDateInput(step.dueAt)} onClick={() => run(paperworkApi.setStepDue(actorId, purchase.id, step.id, fromDateInput(due, true)), { title: t('adminB.paperwork.dueSaved') })}>
              {t('common.save')}
            </Button>
          </div>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <NumberField label={t('paperwork.fee')} value={fee} onChange={setFee} currency="BDT" min={0} disabled={!manage} />
            <Button size="md" variant="secondary" disabled={!manage || (fee ?? undefined) === step.fee && feeNote === (step.feeNote ?? '')} onClick={() => run(paperworkApi.setStepFee(actorId, purchase.id, step.id, fee ?? undefined, feeNote.trim() || undefined), { title: t('adminB.paperwork.feeSaved') })}>
              {t('common.save')}
            </Button>
            <Input className="col-span-2" placeholder={t('adminB.paperwork.feeNote')} aria-label={t('adminB.paperwork.feeNote')} size="sm" value={feeNote} onChange={(e) => setFeeNote(e.target.value)} disabled={!manage} wrapperClassName="col-span-2" />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-text">{t('adminB.paperwork.uploads', { n: fmt.num(step.uploads.length) })}</h4>
          {step.uploads.length === 0 && <p className="text-xs text-text-3">{t('adminB.paperwork.noUploads')}</p>}
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {step.uploads.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setPreview(u)}>
                  <span className="block truncate text-sm text-text">{u.fileName}</span>
                  <span className="block text-2xs text-text-3">
                    {fmt.dateTime(u.uploadedAt)}
                    {u.note ? ` · ${u.note}` : ''}
                  </span>
                </button>
                <StatusChip status={u.status} size="sm" />
                {manage && u.status !== 'accepted' && <Button size="xs" variant="ghost" icon={<Check />} className="text-success" onClick={() => run(paperworkApi.reviewStepDocument(actorId, purchase.id, step.id, u.id, 'accepted'), { title: t('adminB.paperwork.docAccepted') })}>{t('common.approve')}</Button>}
                {manage && u.status !== 'rejected' && <Button size="xs" variant="ghost" icon={<X />} className="text-danger" onClick={() => setRejectId(u.id)}>{t('common.reject')}</Button>}
              </li>
            ))}
          </ul>
          {manage && (
            <div className="flex flex-col gap-2">
              <FileUpload accept=".pdf,image/*" maxSize={450 * 1024} compact value={upload} onChange={(f) => setUpload(f[0] ?? null)} label={t('adminB.paperwork.staffUpload')} />
              {upload && (
                <Button size="sm" icon={<Upload />} className="self-start" onClick={() => {
                  const res = run(paperworkApi.uploadStepDocument(actorId, purchase.id, step.id, { fileName: upload.name, dataUrl: upload.dataUrl, label: t('adminB.paperwork.uploadedByOffice') }), { title: t('adminB.paperwork.uploaded') });
                  if (res) setUpload(null);
                }}>
                  {t('common.upload')}
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-text">{t('adminB.paperwork.notes', { n: fmt.num(step.notes.length) })}</h4>
          <ul className="flex max-h-56 flex-col gap-2 overflow-auto">
            {step.notes.length === 0 && <li className="text-xs text-text-3">{t('adminB.paperwork.noNotes')}</li>}
            {[...step.notes].reverse().map((n, i) => (
              <li key={`${n.at}-${i}`} className="rounded-md bg-surface-2 px-3 py-2 text-xs">
                <span className="font-medium text-text">{displayName(s.staff[n.by] ?? s.users[n.by], lang)}</span>
                <span className="ml-2 text-text-3">{fmt.relative(n.at)}</span>
                <p className="mt-0.5 text-text-2">{n.text}</p>
              </li>
            ))}
          </ul>
          {manage && (
            <div className="flex items-end gap-2">
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('adminB.paperwork.addNote')} aria-label={t('adminB.paperwork.addNote')} wrapperClassName="flex-1" />
              <Button size="sm" variant="secondary" disabled={!note.trim()} onClick={() => {
                const res = run(paperworkApi.addStepNote(actorId, purchase.id, step.id, note), { title: t('adminB.paperwork.noteAdded') });
                if (res) setNote('');
              }}>
                {t('common.add')}
              </Button>
            </div>
          )}
        </div>
      </div>

      <NoteModal open={rejectId !== null} onClose={() => setRejectId(null)} danger title={t('adminB.paperwork.rejectDoc')} description={t('adminB.paperwork.rejectDocHint')} confirmLabel={t('common.reject')} onConfirm={(reason) => {
        if (rejectId) run(paperworkApi.reviewStepDocument(actorId, purchase.id, step.id, rejectId, 'rejected', reason), { title: t('adminB.paperwork.docRejected') });
        setRejectId(null);
      }} />
      {preview && (
        <div className="rounded-lg border border-line p-2">
          <DocumentViewer src={preview.dataUrl} fileName={preview.fileName} title={preview.fileName} height={360} actions={<Button size="xs" variant="ghost" onClick={() => setPreview(null)}>{t('common.close')}</Button>} />
        </div>
      )}
    </Section>
  );
}

// ---------- instalments ----------

function Installments({ purchase }: { purchase: PermanentPurchase }) {
  const { t } = useT();
  const fmt = useFmt();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const [recordIdx, setRecordIdx] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [reference, setReference] = useState('');
  type RowT = PermanentPurchase['installments'][number] & { idx: number };
  const rows: RowT[] = purchase.installments.map((x, idx) => ({ ...x, idx }));
  const columns: Column<RowT>[] = [
    { key: 'n', header: '#', width: 48, cell: (r) => <span className="tabular">{fmt.num(r.idx + 1)}</span> },
    { key: 'due', header: t('paperwork.dueAt'), cell: (r) => <span className={isOverdue(r.dueAt, !!r.paidAt) ? 'text-danger' : undefined}>{fmt.date(r.dueAt)}</span> },
    { key: 'amount', header: t('adminB.paperwork.amount'), align: 'right', numeric: true, cell: (r) => <span className="tabular">{fmt.money(r.amount)}</span> },
    { key: 'paid', header: t('status.paid'), cell: (r) => (r.paidAt ? <Badge tone="success" size="sm">{fmt.date(r.paidAt)}</Badge> : r.paymentId ? <StatusChip status="awaiting_verification" size="sm" /> : <Badge tone="neutral" size="sm">{t('adminB.paperwork.unpaid')}</Badge>) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (r) =>
        !r.paidAt && can('payments.verify') ? (
          <Button size="xs" variant="secondary" icon={<Receipt />} onClick={() => setRecordIdx(r.idx)}>
            {t('adminB.paperwork.recordPaid')}
          </Button>
        ) : null,
    },
  ];
  return (
    <Section title={t('paperwork.installments')} subtitle={t('adminB.paperwork.installmentsHint')} padding="sm">
      <Table<RowT> columns={columns} rows={rows} rowKey={(r) => String(r.idx)} dense />
      <NoteModal
        open={recordIdx !== null}
        onClose={() => setRecordIdx(null)}
        required={false}
        title={t('adminB.paperwork.recordPaidTitle', { n: fmt.num((recordIdx ?? 0) + 1) })}
        description={t('adminB.paperwork.recordPaidHint')}
        confirmLabel={t('adminB.paperwork.recordPaid')}
        onConfirm={() => {
          if (recordIdx === null) return;
          if (!reference.trim()) return;
          const res = run(purchasesApi.recordInstallmentPaid(actorId, purchase.id, recordIdx, method, reference.trim()), { title: t('adminB.paperwork.installmentRecorded') });
          if (res) {
            setRecordIdx(null);
            setReference('');
          }
        }}
      >
        <Select label={t('adminB.paperwork.method')} value={method} onChange={(v) => setMethod(v as PaymentMethod)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_INFO[m].label }))} />
        <Input label={t('adminB.paperwork.reference')} value={reference} onChange={(e) => setReference(e.target.value)} required error={!reference.trim() ? t('common.required') : undefined} />
      </NoteModal>
    </Section>
  );
}

// ---------- owner-side ----------

function OwnerPanel({ unit }: { unit: OwnedUnit }) {
  const { t } = useT();
  const fmt = useFmt();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('owner.manage');
  const [period, setPeriod] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [dueAt, setDueAt] = useState('');
  const outstanding = unit.serviceCharges.filter((c) => !c.paidAt).reduce((a, c) => a + c.amount, 0);
  return (
    <Section title={t('adminB.paperwork.ownerTitle')} subtitle={t('adminB.paperwork.ownerHint', { unit: unit.unitLabel })}>
      {!manage && <InfoBanner tone="info">{t('adminB.paperwork.ownerReadOnly')}</InfoBanner>}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <Select label={t('paperwork.handover')} value={unit.handoverStatus} disabled={!manage} onChange={(v) => run(ownerApi.setHandoverStatus(actorId, unit.id, v as OwnedUnit['handoverStatus']), { title: t('adminB.paperwork.handoverUpdated') })} options={(['pending', 'scheduled', 'done'] as const).map((v) => ({ value: v, label: t(`status.${v}`) }))} />
          <DetailList>
            <Row label={t('adminB.paperwork.outstanding')} value={fmt.money(outstanding)} strong />
            <Row label={t('adminB.paperwork.openRequests')} value={fmt.num(unit.maintenanceRequests.filter((m) => m.status !== 'closed').length)} />
          </DetailList>
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <h4 className="text-sm font-semibold text-text">{t('nav.serviceCharges')}</h4>
          <ul className="flex max-h-40 flex-col gap-1 overflow-auto text-xs">
            {unit.serviceCharges.length === 0 && <li className="text-text-3">{t('adminB.paperwork.noCharges')}</li>}
            {[...unit.serviceCharges].sort((a, b) => b.dueAt.localeCompare(a.dueAt)).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <span>{c.period}</span>
                <span className="tabular">{fmt.money(c.amount)}</span>
                {c.paidAt ? <Badge tone="success" size="sm">{t('status.paid')}</Badge> : <Badge tone={isOverdue(c.dueAt, false) ? 'danger' : 'warn'} size="sm">{fmt.date(c.dueAt, 'short')}</Badge>}
              </li>
            ))}
          </ul>
          {manage && (
            <div className="mt-1 flex flex-col gap-2 border-t border-line pt-2">
              <Input size="sm" label={t('adminB.paperwork.period')} placeholder="2026-Q4" value={period} onChange={(e) => setPeriod(e.target.value)} />
              <NumberField size="sm" label={t('adminB.paperwork.amount')} value={amount} onChange={setAmount} currency="BDT" min={1} />
              <Input size="sm" type="date" label={t('paperwork.dueAt')} value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
              <Button size="sm" disabled={!period.trim() || !(amount && amount > 0) || !dueAt} onClick={() => {
                const res = run(ownerApi.issueServiceCharge(actorId, unit.id, { period: period.trim(), amount: amount!, dueAt: fromDateInput(dueAt, true)! }), { title: t('adminB.paperwork.chargeIssued') });
                if (res) { setPeriod(''); setAmount(null); setDueAt(''); }
              }}>
                {t('adminB.paperwork.issueCharge')}
              </Button>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <h4 className="text-sm font-semibold text-text">{t('nav.maintenance')}</h4>
          <ul className="flex max-h-56 flex-col gap-2 overflow-auto text-xs">
            {unit.maintenanceRequests.length === 0 && <li className="text-text-3">{t('adminB.paperwork.noRequests')}</li>}
            {unit.maintenanceRequests.map((m) => (
              <li key={m.id} className="flex flex-col gap-1">
                <span className="text-text">{m.title}</span>
                <div className="flex items-center gap-2">
                  <span className="text-text-3">{fmt.date(m.createdAt, 'short')}</span>
                  <Select size="sm" aria-label={t('adminB.paperwork.requestStatus')} value={m.status} disabled={!manage} onChange={(v) => run(ownerApi.updateMaintenanceStatus(actorId, unit.id, m.id, v as 'open' | 'in_progress' | 'closed'), { title: t('adminB.paperwork.requestUpdated') })} options={(['open', 'in_progress', 'closed'] as const).map((v) => ({ value: v, label: t(`status.${v}`) }))} wrapperClassName="w-40" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
