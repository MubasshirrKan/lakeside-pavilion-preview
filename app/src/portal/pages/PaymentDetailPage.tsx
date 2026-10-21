import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, DocumentViewer, EmptyState, StatGrid } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { payments, purchases, usePlatform, useReady } from '@/data';
import { PageLoading, Row, StatusChip } from '@/portal/features/shared';
import { PayForm, type PaySubmission } from '@/portal/features/payments/PayForm';
import { VerificationTimeline } from '@/portal/features/payments/VerificationTimeline';
import { propertyName, resolvePaymentTarget, unitDisplayLabel, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

export default function PaymentDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const run = useRunAction();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!ready) return <PageLoading />;
  const target = resolvePaymentTarget(s, id, params.get('installment'));
  const crumbs = [{ label: t('nav.payments'), to: '/payments' }, { label: id ?? '' }];

  if (target.kind === 'missing' || (target.kind === 'order' && target.order.userId !== userId) || (target.kind === 'installment' && target.purchase.userId !== userId)) {
    return (
      <>
        <PageHeader title={t('nav.payments')} compact breadcrumbs={crumbs} />
        <EmptyState title={t('portalB.payments.notFound')} action={<Link to="/payments"><Button size="sm" variant="secondary">{t('nav.payments')}</Button></Link>} />
      </>
    );
  }

  // ----- existing payment: status view -----
  if (target.kind === 'payment') {
    const p = s.payments[target.paymentId];
    if (!p || p.userId !== userId) return <EmptyState title={t('portalB.payments.notFound')} />;
    const order = s.orders[p.orderId];
    const purchase = s.purchases[p.orderId];
    return (
      <>
        <PageHeader
          title={t('portalB.payments.detailTitle')}
          meta={<StatusChip status={p.status} />}
          subtitle={<span className="font-mono text-xs">{p.id}</span>}
          breadcrumbs={crumbs}
          compact
          actions={
            order ? (
              <Link to={`/orders/${order.id}`}><Button variant="secondary" iconRight={<ArrowRight />}>{t('portalB.payments.viewOrder')}</Button></Link>
            ) : purchase ? (
              <Link to={`/buy-unit/${purchase.id}`}><Button variant="secondary" iconRight={<ArrowRight />}>{t('portalB.payments.viewPurchase')}</Button></Link>
            ) : null
          }
        />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
          <div className="flex flex-col gap-4">
            {p.status === 'awaiting_verification' && (
              <div role="status" className="rounded-lg border border-info/30 bg-info-soft/50 p-4">
                <p className="text-sm font-medium text-text">{t('status.awaiting_verification')}</p>
                <p className="mt-0.5 text-xs text-text-2">{t('payments.awaitingHint')}</p>
              </div>
            )}
            {p.status === 'rejected' && (
              <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft/50 p-4">
                <p className="text-sm font-medium text-text">{t('portalB.payments.rejectedTitle')}</p>
                <p className="mt-0.5 text-xs text-text-2">{p.note ?? t('portalB.payments.rejectedHint')}</p>
                {order && order.status === 'rejected' && <p className="mt-2 text-xs text-text-3">{t('portalB.payments.rejectedOrderHint')}</p>}
              </div>
            )}
            {p.status === 'verified' && (
              <div role="status" className="rounded-lg border border-success/40 bg-success-soft/50 p-4">
                <p className="text-sm font-medium text-text">{t('portalB.payments.verifiedTitle')}</p>
                <p className="mt-0.5 text-xs text-text-2">{order ? t('portalB.payments.verifiedOrderHint') : t('portalB.payments.verifiedInstHint')}</p>
              </div>
            )}
            <StatGrid
              columns={3}
              size="sm"
              items={[
                { label: t('payments.amount'), value: fmt.money(p.amount), tone: 'brand' },
                { label: t('payments.method'), value: t(`payments.methods.${p.method}`) },
                { label: t('payments.reference'), value: <span className="font-mono text-sm">{p.reference ?? '—'}</span> },
              ]}
            />
            <Card padding="md">
              <h2 className="mb-2 font-display text-base font-semibold text-text">{t('portalB.payments.for')}</h2>
              <dl className="flex flex-col gap-1.5">
                {order && order.lines.map((l) => <Row key={l.propertyId} label={propertyName(s.properties[l.propertyId], lang)} value={`${fmt.num(l.shares)} × ${fmt.money(l.unitPrice)}`} />)}
                {purchase && <Row label={unitDisplayLabel(purchase.unitLabel)} value={p.note ?? ''} />}
                <Row label={t('payments.submittedAt')} value={fmt.dateTime(p.submittedAt)} />
                {p.verifiedAt && <Row label={t('payments.verifiedAt')} value={fmt.dateTime(p.verifiedAt)} />}
              </dl>
            </Card>
            {p.slipDataUrl && <DocumentViewer src={p.slipDataUrl} title={t('payments.slip')} height={360} />}
          </div>
          <Card padding="md" className="h-fit">
            <h2 className="mb-4 font-display text-base font-semibold text-text">{t('portalB.payments.verificationTimeline')}</h2>
            <VerificationTimeline payment={p} />
          </Card>
        </div>
      </>
    );
  }

  // ----- pay for an order or an instalment -----
  const isOrder = target.kind === 'order';
  const amount = isOrder ? target.order.total : target.index === -1 ? 500_000 : target.purchase.installments[target.index]?.amount ?? 0;
  const title = isOrder ? t('portalB.payments.payOrderTitle') : target.index === -1 ? t('portalB.payments.payBookingTitle') : t('portalB.payments.payInstTitle', { n: target.index + 1 });

  const submit = (sub: PaySubmission) => {
    if (!userId) return;
    setBusy(true);
    const toastMsg = { title: t('portalB.payments.submitted'), description: t('portalB.payments.submittedHint') };
    let paymentId: string | undefined;
    if (target.kind === 'order') {
      const data = run(payments.submitPayment(userId, target.order.id, sub), toastMsg);
      paymentId = data?.payment.id;
    } else if (target.kind === 'installment') {
      const data = run(purchases.submitInstallmentPayment(userId, target.purchase.id, target.index, sub), toastMsg);
      paymentId = data?.id;
    }
    setBusy(false);
    if (paymentId) navigate(`/payments/${paymentId}`, { replace: true });
  };

  if (isOrder && target.order.status !== 'pending_payment') {
    return (
      <>
        <PageHeader title={title} compact breadcrumbs={crumbs} />
        <EmptyState title={t('portalB.payments.orderNotPayable')} description={t(`status.${target.order.status}`)} action={<Link to={`/orders/${target.order.id}`}><Button size="sm" variant="secondary">{t('portalB.payments.viewOrder')}</Button></Link>} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={title} subtitle={isOrder ? <span className="font-mono text-xs">{target.order.id}</span> : unitDisplayLabel(target.purchase.unitLabel)} breadcrumbs={crumbs} compact />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Card padding="md">
          <PayForm amount={amount} allowMfs={isOrder} onSubmit={submit} busy={busy} />
        </Card>
        <Card padding="md" className="h-fit lg:sticky lg:top-[calc(var(--topbar-h)+1rem)]">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-text">
            <Receipt className="size-4 text-brand" aria-hidden />
            {t('portalB.payments.summary')}
          </h2>
          <dl className="flex flex-col gap-1.5">
            {isOrder ? (
              <>
                {target.order.lines.map((l) => <Row key={l.propertyId} label={propertyName(s.properties[l.propertyId], lang)} value={`${fmt.num(l.shares)} × ${fmt.money(l.unitPrice)}`} />)}
                <Row label={t('trading.subtotal')} value={fmt.money(target.order.subtotal)} />
                <Row label={t('trading.fees')} value={fmt.money(target.order.fees)} />
                <Row label={t('trading.total')} value={fmt.money(target.order.total)} strong className="border-t border-line pt-1.5" />
              </>
            ) : (
              <>
                <Row label={t('portalB.buyUnit.unitPrice')} value={fmt.money(target.purchase.price)} />
                <Row label={t('paperwork.paidToDate')} value={fmt.money(target.purchase.paidToDate)} />
                <Row label={title} value={fmt.money(amount)} strong className="border-t border-line pt-1.5" />
                {target.index >= 0 && <Row label={t('paperwork.dueAt')} value={fmt.date(target.purchase.installments[target.index]?.dueAt)} />}
              </>
            )}
          </dl>
          <p className="mt-3 text-xs text-text-3">{t('portalB.payments.summaryNote')}</p>
        </Card>
      </div>
    </>
  );
}
