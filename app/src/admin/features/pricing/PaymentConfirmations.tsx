// Share pricing → two-stage payment confirmation.
// Accounts & Finance enter the amount, transaction ID and receipt details and
// attach the bank statement; the Super Admin checks each item for an exact
// match and marks it Verified (confirmed) or Not Verified (returned).

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BadgeCheck, FileSearch, Paperclip, RotateCcw, Send, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, Card, Checkbox, DocumentViewer, FileUpload, Input, Modal, NumberField, Table, Tabs, Textarea, type BadgeTone, type Column, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { paymentConfirmations as pc, usePlatform, type PaymentConfirmation, type PaymentConfirmationChecks, type PaymentConfirmationStatus, type Property } from '@/data';
import { DetailList, InfoBanner, Row, personName, todayLocal, useFmt, useRunAction, useStaff } from '@/admin/features/shared';

const STATUS_TONE: Record<PaymentConfirmationStatus, BadgeTone> = { pending_super_admin: 'warn', verified: 'success', not_verified: 'danger' };
const NO_CHECKS: PaymentConfirmationChecks = { amount: false, statement: false, transactionId: false, receipt: false };
type Filter = 'all' | PaymentConfirmationStatus;

export function PaymentConfirmationsPanel({ property }: { property: Property }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { role } = useStaff();
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: 'new' } | { mode: 'resubmit'; item: PaymentConfirmation } | null>(null);

  const all = useMemo(() => pc.selectPaymentConfirmations(s, property.id), [s, property.id]);
  const rows = filter === 'all' ? all : all.filter((r) => r.status === filter);
  const count = (st: PaymentConfirmationStatus) => all.filter((r) => r.status === st).length;
  const open = openId ? s.paymentConfirmations?.[openId] : undefined;
  const isFinance = role === 'finance';
  const isSuper = role === 'super_admin';

  const columns: Column<PaymentConfirmation>[] = [
    { key: 'submittedAt', header: t('payConfirm.submitted'), cell: (r) => <span className="text-xs text-text-2">{fmt.dateTime(r.submittedAt)}</span>, sortable: true, hideBelow: 'md' },
    { key: 'payerName', header: t('payConfirm.payer'), cell: (r) => <span className="font-medium text-text">{r.payerName}</span> },
    { key: 'amount', header: t('payConfirm.amount'), align: 'right', numeric: true, cell: (r) => fmt.bdt(r.amount), sortable: true },
    { key: 'transactionId', header: t('payConfirm.transactionId'), cell: (r) => <span className="font-mono text-xs">{r.transactionId}</span>, hideBelow: 'sm' },
    { key: 'status', header: t('payConfirm.status'), cell: (r) => <Badge tone={STATUS_TONE[r.status]} size="sm" dot>{t(`payConfirm.statuses.${r.status}`)}</Badge> },
  ];

  return (
    <Card padding="md" as="section" aria-labelledby="pay-confirm-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="pay-confirm-title" className="flex items-center gap-2 text-sm font-semibold text-text">
            <ShieldCheck className="size-4 text-brand" aria-hidden /> {t('payConfirm.title')}
          </h3>
          <p className="mt-0.5 text-xs text-text-3">{t('payConfirm.subtitle')}</p>
        </div>
        {isFinance && (
          <Button size="sm" icon={<Send />} onClick={() => setForm({ mode: 'new' })}>{t('payConfirm.submitNew')}</Button>
        )}
      </div>

      {/* Workflow strip */}
      <ol className="mt-4 grid gap-2 text-xs sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center" aria-label={t('payConfirm.workflow')}>
        <WorkflowStep n={1} title={t('payConfirm.step1')} hint={t('payConfirm.step1Hint')} active={isFinance} />
        <ArrowRight className="mx-auto hidden size-4 text-text-3 sm:block" aria-hidden />
        <WorkflowStep n={2} title={t('payConfirm.step2')} hint={t('payConfirm.step2Hint')} active={isSuper} />
        <ArrowRight className="mx-auto hidden size-4 text-text-3 sm:block" aria-hidden />
        <WorkflowStep n={3} title={t('payConfirm.step3')} hint={t('payConfirm.step3Hint')} />
      </ol>

      <InfoBanner tone="warn" className="mt-4">{t('payConfirm.notFinal')}</InfoBanner>
      {!isFinance && !isSuper && <InfoBanner tone="info" className="mt-3">{t('payConfirm.readOnly')}</InfoBanner>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Tabs<Filter>
          size="sm"
          variant="segmented"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: `${t('common.all')} (${fmt.num(all.length)})` },
            { value: 'pending_super_admin', label: `${t('payConfirm.statuses.pending_super_admin')} (${fmt.num(count('pending_super_admin'))})` },
            { value: 'not_verified', label: `${t('payConfirm.statuses.not_verified')} (${fmt.num(count('not_verified'))})` },
            { value: 'verified', label: `${t('payConfirm.statuses.verified')} (${fmt.num(count('verified'))})` },
          ]}
        />
      </div>

      <Table
        className="mt-3"
        dense
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={(r) => setOpenId(r.id)}
        defaultSort={{ key: 'submittedAt', direction: 'desc' }}
        pageSize={8}
        emptyTitle={t('payConfirm.empty')}
        caption={t('payConfirm.title')}
      />

      <ReviewModal
        item={open}
        onClose={() => setOpenId(null)}
        onResubmit={(item) => {
          setOpenId(null);
          setForm({ mode: 'resubmit', item });
        }}
        lang={lang}
      />
      <SubmitModal property={property} state={form} onClose={() => setForm(null)} />
    </Card>
  );
}

function WorkflowStep({ n, title, hint, active }: { n: number; title: string; hint: string; active?: boolean }) {
  return (
    <li className={cn('flex items-start gap-2.5 rounded-md border p-2.5', active ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface-2')}>
      <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold', active ? 'bg-brand text-text-on-brand' : 'bg-surface text-text-2 ring-1 ring-line')}>{n}</span>
      <span className="min-w-0">
        <span className="block font-semibold text-text">{title}</span>
        <span className="block text-text-3">{hint}</span>
      </span>
    </li>
  );
}

// ---------- Super Admin review ----------

function ReviewModal({ item, onClose, onResubmit, lang }: { item?: PaymentConfirmation; onClose: () => void; onResubmit: (item: PaymentConfirmation) => void; lang: 'en' | 'bn' }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { staffId, role } = useStaff();
  const run = useRunAction();
  const [checks, setChecks] = useState<PaymentConfirmationChecks>(NO_CHECKS);
  const [note, setNote] = useState('');
  const [doc, setDoc] = useState<'statement' | 'receipt'>('statement');
  const [mode, setMode] = useState<'review' | 'reject'>('review');

  useEffect(() => {
    setChecks(NO_CHECKS);
    setNote('');
    setDoc('statement');
    setMode('review');
  }, [item?.id]);

  if (!item) return null;
  const pending = item.status === 'pending_super_admin';
  const canReview = role === 'super_admin' && pending && item.submittedBy !== staffId;
  const ownSubmission = role === 'super_admin' && pending && item.submittedBy === staffId;
  const allChecked = Object.values(checks).every(Boolean);
  const attachment = doc === 'statement' ? item.statement : item.receipt;

  const decide = (decision: 'verified' | 'not_verified') => {
    if (!staffId) return;
    const res = pc.review(staffId, item.id, decision, checks, note || undefined);
    const ok = run(res, { title: decision === 'verified' ? t('payConfirm.verifiedToast') : t('payConfirm.returnedToast'), description: `${item.payerName} · ${fmt.bdt(item.amount)}` });
    if (ok) onClose();
  };

  const checkItems: { key: keyof PaymentConfirmationChecks; label: string; value: string }[] = [
    { key: 'amount', label: t('payConfirm.checkAmount'), value: fmt.bdt(item.amount) },
    { key: 'statement', label: t('payConfirm.checkStatement'), value: item.statement.name },
    { key: 'transactionId', label: t('payConfirm.checkTxn'), value: item.transactionId },
    { key: 'receipt', label: t('payConfirm.checkReceipt'), value: `${item.receiptNo} · ${fmt.date(item.receiptDate)}` },
  ];

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`${item.payerName} · ${fmt.bdt(item.amount)}`}
      description={t('payConfirm.reviewTitle')}
      footer={
        canReview ? (
          mode === 'review' ? (
            <>
              <Button variant="danger" icon={<XCircle />} onClick={() => setMode('reject')}>{t('payConfirm.notVerified')}</Button>
              <Button icon={<BadgeCheck />} disabled={!allChecked} onClick={() => decide('verified')}>{t('payConfirm.verify')}</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setMode('review')}>{t('common.back')}</Button>
              <Button variant="danger" icon={<RotateCcw />} disabled={!note.trim()} onClick={() => decide('not_verified')}>{t('payConfirm.returnToFinance')}</Button>
            </>
          )
        ) : role === 'finance' && item.status === 'not_verified' ? (
          <>
            <Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>
            <Button icon={<Send />} onClick={() => onResubmit(item)}>{t('payConfirm.correctResubmit')}</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>
        )
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[item.status]} dot>{t(`payConfirm.statuses.${item.status}`)}</Badge>
            {item.status === 'verified' && <span className="text-xs text-success">{t('payConfirm.confirmedNote')}</span>}
          </div>
          <DetailList>
            <Row label={t('payConfirm.payer')} value={item.payerName} />
            <Row label={t('payConfirm.amount')} value={fmt.bdt(item.amount)} strong />
            <Row label={t('payConfirm.transactionId')} value={item.transactionId} mono />
            <Row label={t('payConfirm.bank')} value={item.bankName} />
            <Row label={t('payConfirm.receiptNo')} value={item.receiptNo} mono />
            <Row label={t('payConfirm.receiptDate')} value={fmt.date(item.receiptDate)} />
            <Row label={t('payConfirm.submittedBy')} value={`${personName(s, item.submittedBy, lang)} · ${fmt.dateTime(item.submittedAt)}`} />
            {item.reviewedBy && <Row label={t('payConfirm.reviewedBy')} value={`${personName(s, item.reviewedBy, lang)} · ${fmt.dateTime(item.reviewedAt)}`} />}
          </DetailList>
          {item.financeNote && <InfoBanner tone="info" title={t('payConfirm.financeNote')}>{item.financeNote}</InfoBanner>}
          {item.status === 'not_verified' && item.reviewNote && (
            <InfoBanner tone="danger" title={t('payConfirm.returnedTitle')}>
              {item.reviewNote}
              <span className="mt-1 block text-xs">{t('payConfirm.returnedHint')}</span>
            </InfoBanner>
          )}

          {canReview && mode === 'review' && (
            <fieldset className="rounded-lg border border-line p-3">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-text-3">{t('payConfirm.matchChecklist')}</legend>
              <div className="flex flex-col gap-2.5">
                {checkItems.map((c) => (
                  <Checkbox key={c.key} label={c.label} hint={c.value} checked={checks[c.key]} onChange={(e) => setChecks((x) => ({ ...x, [c.key]: e.target.checked }))} />
                ))}
              </div>
              {!allChecked && <p className="mt-3 text-xs text-text-3">{t('payConfirm.checkAllHint')}</p>}
            </fieldset>
          )}
          {canReview && mode === 'reject' && (
            <Textarea label={t('payConfirm.rejectReason')} value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={t('payConfirm.rejectPlaceholder')} hint={t('payConfirm.rejectHint')} />
          )}
          {ownSubmission && <InfoBanner tone="warn">{t('payConfirm.ownSubmission')}</InfoBanner>}
          {role !== 'super_admin' && pending && <InfoBanner tone="info">{t('payConfirm.awaitingSuper')}</InfoBanner>}

          {item.history.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-3">{t('payConfirm.history')}</h4>
              <ul className="mt-2 flex flex-col gap-1.5 text-xs">
                {item.history.map((h, i) => (
                  <li key={i} className="flex flex-wrap gap-x-2 text-text-2">
                    <span className="tabular text-text-3">{fmt.dateTime(h.at)}</span>
                    <span className="font-medium text-text">{t(`payConfirm.actions.${h.action}`)}</span>
                    <span>{personName(s, h.actorId, lang)}</span>
                    {h.note && <span className="w-full text-text-3">“{h.note}”</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <Tabs<'statement' | 'receipt'>
            size="sm"
            variant="segmented"
            value={doc}
            onChange={setDoc}
            items={[
              { value: 'statement', label: t('payConfirm.bankStatement') },
              { value: 'receipt', label: t('payConfirm.receipt'), disabled: !item.receipt },
            ]}
          />
          {attachment?.dataUrl ? (
            <DocumentViewer src={attachment.dataUrl} fileName={attachment.name} title={attachment.name} height={360} />
          ) : (
            <div className="flex h-[200px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-sm text-text-3">
              <FileSearch className="size-6" aria-hidden />
              {attachment ? attachment.name : t('payConfirm.noAttachment')}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------- Accounts & Finance submission ----------

const toFile = (a?: { name: string; dataUrl?: string; size?: number }): UploadedFile[] => (a?.dataUrl ? [{ name: a.name, dataUrl: a.dataUrl, size: a.size ?? 0, type: a.dataUrl.slice(5, a.dataUrl.indexOf(';')), lastModified: 0 }] : []);

function SubmitModal({ property, state, onClose }: { property: Property; state: { mode: 'new' } | { mode: 'resubmit'; item: PaymentConfirmation } | null; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const { staffId } = useStaff();
  const run = useRunAction();
  const editing = state?.mode === 'resubmit' ? state.item : undefined;
  const [payer, setPayer] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [txn, setTxn] = useState('');
  const [bank, setBank] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayLocal());
  const [statement, setStatement] = useState<UploadedFile[]>([]);
  const [receipt, setReceipt] = useState<UploadedFile[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!state) return;
    setPayer(editing?.payerName ?? '');
    setAmount(editing?.amount ?? null);
    setTxn(editing?.transactionId ?? '');
    setBank(editing?.bankName ?? '');
    setReceiptNo(editing?.receiptNo ?? '');
    setReceiptDate(editing ? editing.receiptDate.slice(0, 10) : todayLocal());
    setStatement(toFile(editing?.statement));
    setReceipt(toFile(editing?.receipt));
    setNote('');
  }, [state, editing]);

  const ready = payer.trim() && amount && amount > 0 && txn.trim() && bank.trim() && receiptNo.trim() && receiptDate && statement.length > 0 && (!editing || note.trim());

  const submit = () => {
    if (!staffId || !amount) return;
    setBusy(true);
    const input = {
      propertyId: editing?.propertyId ?? property.id,
      payerName: payer,
      amount,
      transactionId: txn,
      bankName: bank,
      receiptNo,
      receiptDate: new Date(`${receiptDate}T12:00:00`).toISOString(),
      statement: statement[0] ? { name: statement[0].name, dataUrl: statement[0].dataUrl, size: statement[0].size } : editing?.statement,
      receipt: receipt[0] ? { name: receipt[0].name, dataUrl: receipt[0].dataUrl, size: receipt[0].size } : undefined,
      note: note || undefined,
    };
    const res = editing ? pc.resubmit(staffId, editing.id, input) : pc.submit(staffId, input);
    setBusy(false);
    if (run(res, { title: t('payConfirm.sentToast'), description: `${payer} · ${fmt.bdt(amount)}` })) onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      size="lg"
      title={editing ? t('payConfirm.resubmitTitle') : t('payConfirm.submitTitle')}
      description={t('payConfirm.submitDesc')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
          <Button icon={<Send />} loading={busy} disabled={!ready} onClick={submit}>{t('payConfirm.sendToSuper')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {editing?.reviewNote && <InfoBanner tone="danger" title={t('payConfirm.returnedTitle')}>{editing.reviewNote}</InfoBanner>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label={t('payConfirm.payer')} value={payer} onChange={(e) => setPayer(e.target.value)} required />
          <NumberField label={t('payConfirm.amount')} value={amount} onChange={setAmount} currency="BDT" min={1} required />
          <Input label={t('payConfirm.transactionId')} value={txn} onChange={(e) => setTxn(e.target.value)} className="font-mono" required />
          <Input label={t('payConfirm.bank')} value={bank} onChange={(e) => setBank(e.target.value)} required />
          <Input label={t('payConfirm.receiptNo')} value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} className="font-mono" required />
          <Input label={t('payConfirm.receiptDate')} type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} max={todayLocal()} required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FileUpload compact accept="image/*,.pdf" maxSize={2 * 1024 * 1024} value={statement} onChange={setStatement} label={<span className="inline-flex items-center gap-1"><Paperclip className="size-3.5" />{t('payConfirm.bankStatement')}</span>} hint={t('payConfirm.statementHint')} />
          <FileUpload compact accept="image/*,.pdf" maxSize={2 * 1024 * 1024} value={receipt} onChange={setReceipt} label={t('payConfirm.receiptFile')} hint={t('common.optional')} />
        </div>
        <Textarea
          label={editing ? t('payConfirm.resubmitNote') : t('payConfirm.noteForSuper')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          optionalText={editing ? undefined : t('common.optional')}
          placeholder={editing ? t('payConfirm.resubmitPlaceholder') : undefined}
        />
        <InfoBanner tone="warn">{t('payConfirm.notFinal')}</InfoBanner>
      </div>
    </Modal>
  );
}
