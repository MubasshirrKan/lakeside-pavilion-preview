import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, FileImage, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Card, DocumentViewer, EmptyState, Input } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { PAYMENT_METHOD_INFO, format, needsChecker, payments as paymentActions, selectPendingPayments, settingsOf, usePlatform, useReady, type Payment } from '@/data';
import { AuditTrail, DetailList, Flag, InfoBanner, MakerCheckerBadge, NoteModal, PageLoading, RoleGate, Row, SlaBar, StatusChip, makerCheckerState, personName, propertyLabel, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { checkReference, compareReference, investorExposure } from '@/admin/features/payments/referenceCheck';

export default function PaymentDetailPage() {
  const { id } = useParams();
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const navigate = useNavigate();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const settings = settingsOf(s);
  const [entered, setEntered] = useState('');
  const [modal, setModal] = useState<'reject' | 'refund' | 'verifyNote' | null>(null);
  const [busy, setBusy] = useState(false);

  const payment: Payment | undefined = id ? s.payments[id] : undefined;
  const queue = useMemo(() => selectPendingPayments(s), [s]);
  const idx = payment ? queue.findIndex((p) => p.id === payment.id) : -1;
  const next = idx >= 0 ? queue[idx + 1] ?? queue[0] : queue[0];
  const prev = idx > 0 ? queue[idx - 1] : undefined;

  if (!ready) return <PageLoading />;
  if (!payment) {
    return (
      <>
        <PageHeader title={t('admin.payments')} compact breadcrumbs={[{ label: t('admin.payments'), to: '/admin/payments' }, { label: id ?? '' }]} />
        <EmptyState title={t('adminA.payments.notFound')} action={<Link to="/admin/payments"><Button variant="secondary">{t('adminA.payments.backToQueue')}</Button></Link>} />
      </>
    );
  }

  const order = s.orders[payment.orderId];
  const investor = s.users[payment.userId];
  const info = PAYMENT_METHOD_INFO[payment.method];
  const mcState = makerCheckerState(payment, settings.makerCheckerThreshold);
  const dual = needsChecker(payment.amount, settings.makerCheckerThreshold);
  const refCheck = checkReference(s, payment);
  const compare = compareReference(entered, payment.reference);
  const exposure = investorExposure(s, payment.userId);
  const awaiting = payment.status === 'awaiting_verification';
  const isMaker = payment.verifiedBy === staffId;
  const canVerify = can('payments.verify');
  const canCheck = can('payments.check');
  const cashFlag = payment.method === 'cash_office' && payment.amount >= settings.cashReportThreshold;

  // what the verify button means for this user right now
  let verifyMode: 'single' | 'maker' | 'checker' | 'blocked_same_actor' | 'blocked_permission' | null = null;
  if (awaiting) {
    if (!dual) verifyMode = canVerify ? 'single' : 'blocked_permission';
    else if (!payment.verifiedBy) verifyMode = canVerify ? 'maker' : 'blocked_permission';
    else if (isMaker) verifyMode = 'blocked_same_actor';
    else verifyMode = canCheck ? 'checker' : 'blocked_permission';
  }

  const goNext = () => {
    const target = next && next.id !== payment.id ? next : undefined;
    navigate(target ? `/admin/payments/${target.id}` : '/admin/payments');
  };

  const verify = (note?: string) => {
    if (!staffId) return;
    setBusy(true);
    const res = paymentActions.verifyPayment(staffId, payment.id, note);
    setBusy(false);
    const data = run(res, {
      title: res.ok && res.data.awaitingChecker ? t('adminA.payments.makerToast') : t('adminA.payments.verifiedToast', { amount: fmt.money(payment.amount) }),
      description: res.ok && res.data.awaitingChecker ? t('adminA.payments.makerToastHint') : res.ok && res.data.order ? t('adminA.payments.orderConfirmed', { id: res.data.order.id }) : undefined,
    });
    setModal(null);
    if (data) goNext();
  };

  const reject = (note: string) => {
    if (!staffId) return;
    setBusy(true);
    const data = run(paymentActions.rejectPayment(staffId, payment.id, note), { title: t('adminA.payments.rejectedToast'), description: t('adminA.payments.investorNotified') });
    setBusy(false);
    setModal(null);
    if (data) goNext();
  };

  const refund = (note: string) => {
    if (!staffId) return;
    setBusy(true);
    run(paymentActions.refundPayment(staffId, payment.id, note), { title: t('adminA.payments.refundedToast') });
    setBusy(false);
    setModal(null);
  };

  const slipIsData = !!payment.slipDataUrl && (payment.slipDataUrl.startsWith('data:') || payment.slipDataUrl.startsWith('/'));

  return (
    <>
      <PageHeader
        compact
        breadcrumbs={[{ label: t('admin.payments'), to: '/admin/payments' }, { label: payment.id }]}
        title={t('adminA.payments.detailTitle')}
        meta={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusChip status={payment.status} size="sm" />
            <MakerCheckerBadge state={mcState} makerName={payment.verifiedBy ? personName(s, payment.verifiedBy, lang) : undefined} checkerName={payment.checkedBy ? personName(s, payment.checkedBy, lang) : undefined} />
            {cashFlag && <Badge tone="danger" size="sm">{t('adminA.payments.cashReport')}</Badge>}
          </span>
        }
        subtitle={<span className="font-mono text-xs">{payment.id} · {t('adminA.payments.order')} {payment.orderId}</span>}
      >
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" icon={<ArrowLeft />} disabled={!prev} onClick={() => prev && navigate(`/admin/payments/${prev.id}`)}>
              {t('adminA.kyc.previous')}
            </Button>
            <Button size="sm" variant="secondary" iconRight={<ArrowRight />} disabled={!next || next.id === payment.id} onClick={goNext}>
              {t('adminA.kyc.nextInQueue')}
            </Button>
        </div>
      </PageHeader>
      <RoleGate permission="payments.verify" className="mb-4">{null}</RoleGate>
      {mcState === 'awaiting_checker' && (
        <InfoBanner tone={isMaker ? 'warn' : 'info'} className="mb-4" title={isMaker ? t('adminA.payments.youAreMakerTitle') : t('adminA.payments.checkerNeededTitle', { maker: personName(s, payment.verifiedBy, lang) })}>
          {isMaker ? t('adminA.payments.youAreMakerBody') : t('adminA.payments.checkerNeededBody')}
        </InfoBanner>
      )}
      {cashFlag && <InfoBanner tone="danger" className="mb-4" title={t('adminA.payments.cashReportTitle')}>{t('adminA.payments.cashReportBody', { threshold: fmt.money(settings.cashReportThreshold) })}</InfoBanner>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Amount + method */}
          <Card padding="md">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-text-3">{t('payments.amount')}</p>
                <p className="font-display text-3xl font-semibold tabular text-text">{fmt.money(payment.amount)}</p>
                <p className="text-xs text-text-3">{fmt.currency === 'BDT' ? `≈ ${format.money(payment.amount, 'USD', lang, { decimals: 0 })}` : `= ${fmt.bdt(payment.amount)}`}</p>
              </div>
              <div className="text-right">
                <Badge tone="brand" size="md">{lang === 'bn' ? info.labelBn : info.label}</Badge>
                <p className="mt-1 text-xs text-text-3">{t('payments.submittedAt')}: {fmt.dateTime(payment.submittedAt)}</p>
              </div>
            </div>
            {awaiting && <SlaBar since={payment.submittedAt} slaHours={24} className="mt-4" />}
          </Card>

          {/* Order lines */}
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.payments.orderLines')}</h3>
            {order ? (
              <>
                <div className="overflow-x-auto scroll-thin">
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase tracking-wide text-text-3">
                      <tr>
                        <th className="py-1.5 text-left font-semibold">{t('adminA.shared.property')}</th>
                        <th className="py-1.5 text-right font-semibold">{t('adminA.shared.shares')}</th>
                        <th className="py-1.5 text-right font-semibold">{t('adminA.shared.unitPrice')}</th>
                        <th className="py-1.5 text-right font-semibold">{t('adminA.shared.lineTotal')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.lines.map((l, i) => (
                        <tr key={i} className="border-t border-line">
                          <td className="py-2 text-text">{propertyLabel(s.properties[l.propertyId], lang)}</td>
                          <td className="py-2 text-right tabular">{fmt.num(l.shares)}</td>
                          <td className="py-2 text-right tabular">{fmt.money(l.unitPrice)}</td>
                          <td className="py-2 text-right tabular font-medium">{fmt.money(l.shares * l.unitPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <DetailList className="mt-2">
                  <Row label={t('adminA.shared.subtotal')} value={fmt.money(order.subtotal)} />
                  <Row label={t('adminA.shared.fees')} value={fmt.money(order.fees)} />
                  <Row label={t('adminA.shared.total')} value={fmt.money(order.total)} strong />
                  <Row label={t('adminA.shared.orderStatus')} value={<StatusChip status={order.status} size="sm" />} />
                </DetailList>
                {order.total !== payment.amount && <InfoBanner tone="danger" className="mt-3" title={t('adminA.payments.amountMismatch', { order: fmt.money(order.total), paid: fmt.money(payment.amount) })} />}
              </>
            ) : (
              <p className="text-sm text-text-3">{t('adminA.payments.orderMissing')}</p>
            )}
          </Card>

          {/* Slip / proof */}
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.payments.proof')}</h3>
            {slipIsData ? (
              <DocumentViewer src={payment.slipDataUrl} title={t('payments.slip')} fileName={`${payment.id}.jpg`} height={420} />
            ) : payment.slipDataUrl ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface-2 p-6 text-center">
                <FileImage className="size-10 text-text-3" aria-hidden />
                <p className="font-mono text-xs text-text-3">{payment.slipDataUrl}</p>
                <p className="max-w-sm text-xs text-text-3">{t('adminA.payments.slipUnavailable')}</p>
              </div>
            ) : (
              <p className="text-sm text-text-3">{t('adminA.payments.noSlip')}</p>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {/* Reference helper */}
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.payments.referenceHelper')}</h3>
            <DetailList>
              <Row label={t('payments.reference')} value={payment.reference ?? '—'} mono />
              <Row
                label={t('adminA.payments.formatCheck')}
                value={
                  <Badge tone={refCheck.verdict === 'valid' ? 'success' : refCheck.verdict === 'invalid' ? 'danger' : refCheck.verdict === 'missing' ? 'warn' : 'neutral'} size="sm">
                    {t(`adminA.payments.ref.${refCheck.verdict}`)}
                  </Badge>
                }
              />
              {refCheck.rule && <Row label={t('adminA.payments.expectedFormat')} value={<span className="text-xs text-text-2">{t(`adminA.payments.refFormat.${refCheck.rule.key}`)} · {t('adminA.payments.example')} {refCheck.rule.example}</span>} />}
              <Row label={t('adminA.payments.duplicates')} value={refCheck.duplicates.length ? <Badge tone="danger" size="sm">{t('adminA.payments.duplicateCount', { count: fmt.num(refCheck.duplicates.length) })}</Badge> : <Badge tone="success" size="sm">{t('common.none')}</Badge>} />
            </DetailList>
            {refCheck.duplicates.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 text-xs">
                {refCheck.duplicates.map((d) => (
                  <li key={d.id}>
                    <Link to={`/admin/payments/${d.id}`} className="font-mono">{d.id}</Link> · {personName(s, d.userId, lang)} · <StatusChip status={d.status} size="sm" />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Input size="sm" label={t('adminA.payments.compareLabel')} hint={t('adminA.payments.compareHint')} placeholder={refCheck.rule?.example} value={entered} onChange={(e) => setEntered(e.target.value)} />
              {compare !== 'empty' && (
                <p className={compare === 'match' ? 'mt-1 text-xs font-medium text-success' : 'mt-1 text-xs font-medium text-danger'}>{compare === 'match' ? t('adminA.payments.compareMatch') : t('adminA.payments.compareMismatch')}</p>
              )}
            </div>
            <p className="mt-3 text-xs text-text-3">{info.hint}</p>
          </Card>

          {/* Actions */}
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.shared.decision')}</h3>
            {awaiting ? (
              <div className="flex flex-col gap-2">
                {dual && (
                  <p className="text-xs text-text-2">{t('adminA.payments.dualControl', { threshold: fmt.money(settings.makerCheckerThreshold) })}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    icon={verifyMode === 'checker' ? <ShieldCheck /> : <BadgeCheck />}
                    disabled={!verifyMode || verifyMode.startsWith('blocked')}
                    loading={busy}
                    onClick={() => setModal('verifyNote')}
                  >
                    {verifyMode === 'checker' ? t('adminA.payments.confirmAsChecker') : verifyMode === 'maker' ? t('adminA.payments.approveAsMaker') : t('common.verify')}
                  </Button>
                  <Button variant="danger" icon={<X />} disabled={!canVerify} loading={busy} onClick={() => setModal('reject')}>
                    {t('common.reject')}
                  </Button>
                </div>
                {verifyMode === 'blocked_same_actor' && <p className="text-xs text-warn">{t('adminA.payments.sameActorBlocked')}</p>}
                {verifyMode === 'blocked_permission' && <p className="text-xs text-text-3">{t('adminA.payments.permissionBlocked')}</p>}
              </div>
            ) : payment.status === 'verified' ? (
              <div className="flex flex-col gap-2">
                <DetailList>
                  <Row label={t('payments.verifiedAt')} value={fmt.dateTime(payment.verifiedAt)} />
                  <Row label={t('payments.maker')} value={personName(s, payment.verifiedBy, lang)} />
                  {payment.checkedBy && <Row label={t('payments.checker')} value={personName(s, payment.checkedBy, lang)} />}
                </DetailList>
                <Button variant="secondary" icon={<RotateCcw />} disabled={!canVerify} onClick={() => setModal('refund')} className="self-start">
                  {t('adminA.payments.refund')}
                </Button>
              </div>
            ) : (
              <DetailList>
                <Row label={t('adminA.shared.status')} value={<StatusChip status={payment.status} size="sm" />} />
                <Row label={t('adminA.shared.decidedBy')} value={personName(s, payment.verifiedBy, lang)} />
                <Row label={t('adminA.shared.note')} value={payment.note ?? '—'} />
              </DetailList>
            )}
            {payment.note && awaiting && <p className="mt-3 rounded-md bg-surface-2 px-3 py-2 text-xs text-text-2">{payment.note}</p>}
          </Card>

          {/* Investor summary */}
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.payments.investorSummary')}</h3>
            {investor ? (
              <>
                <div className="mb-2 flex items-center gap-3">
                  <Avatar name={investor.name} src={investor.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text">{lang === 'bn' && investor.nameBn ? investor.nameBn : investor.name}</p>
                    <p className="truncate font-mono text-xs text-text-3">{investor.phone}</p>
                  </div>
                  <Link to={`/admin/kyc/${investor.id}`} className="ml-auto text-xs">{t('adminA.registrations.openKyc')}</Link>
                </div>
                <DetailList>
                  <Row label={t('adminA.shared.kycStatus')} value={<StatusChip status={investor.kyc.status} size="sm" />} />
                  <Row label={t('adminA.shared.kycLevel')} value={t(`kyc.level${investor.kyc.level}`)} />
                  <Row label={t('adminA.shared.registration')} value={<StatusChip status={investor.registrationStatus} size="sm" />} />
                  <Row label={t('adminA.shared.flags')} value={investor.isNrb || investor.kyc.pep ? <span className="flex justify-end gap-1"><Flag on={investor.isNrb} label={t('adminA.shared.nrb')} tone="info" /><Flag on={investor.kyc.pep} label={t('adminA.shared.pep')} tone="danger" /></span> : '—'} />
                  <Row label={t('adminA.payments.activeShares')} value={fmt.num(exposure.activeShares)} />
                  <Row label={t('adminA.payments.invested')} value={fmt.money(exposure.invested, { short: true })} />
                  <Row label={t('adminA.payments.pendingOrders')} value={fmt.num(exposure.pendingOrders)} />
                </DetailList>
                {investor.kyc.status !== 'approved' && <InfoBanner tone="warn" className="mt-3" title={t('adminA.payments.kycNotApproved')} />}
              </>
            ) : (
              <p className="text-sm text-text-3">{t('adminA.payments.investorMissing')}</p>
            )}
          </Card>

          <AuditTrail targetType="payment" targetId={payment.id} initial={8} />
        </div>
      </div>

      <NoteModal open={modal === 'verifyNote'} onClose={() => setModal(null)} onConfirm={(note) => verify(note || undefined)} required={false} loading={busy} title={verifyMode === 'checker' ? t('adminA.payments.confirmAsChecker') : verifyMode === 'maker' ? t('adminA.payments.approveAsMaker') : t('adminA.payments.verifyTitle')} description={verifyMode === 'maker' ? t('adminA.payments.makerModalHint') : verifyMode === 'checker' ? t('adminA.payments.checkerModalHint', { maker: personName(s, payment.verifiedBy, lang) }) : t('adminA.payments.verifyModalHint', { amount: fmt.money(payment.amount) })} confirmLabel={t('common.confirm')}>
        <DetailList>
          <Row label={t('payments.amount')} value={fmt.money(payment.amount)} strong />
          <Row label={t('payments.reference')} value={payment.reference ?? '—'} mono />
          <Row label={t('adminA.payments.formatCheck')} value={t(`adminA.payments.ref.${refCheck.verdict}`)} />
        </DetailList>
        {refCheck.verdict === 'invalid' && <InfoBanner tone="warn" title={t('adminA.payments.verifyDespiteInvalid')} />}
      </NoteModal>
      <NoteModal open={modal === 'reject'} onClose={() => setModal(null)} onConfirm={reject} danger loading={busy} title={t('adminA.payments.rejectTitle')} description={t('adminA.payments.rejectHint')} label={t('adminA.shared.reason')} confirmLabel={t('common.reject')} placeholder={t('adminA.payments.rejectPlaceholder')} />
      <NoteModal open={modal === 'refund'} onClose={() => setModal(null)} onConfirm={refund} loading={busy} title={t('adminA.payments.refundTitle')} description={t('adminA.payments.refundHint')} label={t('adminA.shared.reason')} confirmLabel={t('adminA.payments.refund')}>
        <InfoBanner tone="warn" title={t('adminA.payments.refundWarn')} />
      </NoteModal>
    </>
  );
}
