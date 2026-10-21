import { Stepper, type StepperStep } from '@/components/ui';
import { useT } from '@/i18n/useT';
import type { Order, Payment } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapterB';

/** Pending payment → Verifying → Confirmed / Rejected / Cancelled, as a vertical stepper. */
export function OrderTimeline({ order, payment }: { order: Order; payment?: Payment }) {
  const { t } = useT();
  const fmt = useFmt();
  const isSell = order.side === 'sell';
  const terminal = order.status === 'confirmed' || order.status === 'rejected' || order.status === 'cancelled';
  const steps: StepperStep[] = [];

  if (!isSell) {
    steps.push({
      id: 'pending',
      title: t('status.pending_payment'),
      description: fmt.dateTime(order.createdAt),
      status: order.status === 'pending_payment' ? 'current' : order.status === 'cancelled' && !order.paymentId ? 'error' : 'done',
    });
  }
  steps.push({
    id: 'verifying',
    title: isSell ? t('portalB.orders.sellReview') : t('status.verifying'),
    description: payment ? t('portalB.orders.paymentSubmitted', { method: t(`payments.methods.${payment.method}`), date: fmt.dateTime(payment.submittedAt) }) : isSell ? t('portalB.orders.sellReviewHint') : t('portalB.orders.verifyingHint'),
    status: order.status === 'verifying' ? 'waiting' : order.status === 'confirmed' || order.status === 'rejected' ? 'done' : order.status === 'cancelled' && order.paymentId ? 'error' : 'upcoming',
  });
  const finalTitle = order.status === 'rejected' ? t('status.rejected') : order.status === 'cancelled' ? t('status.cancelled') : t('status.confirmed');
  steps.push({
    id: 'final',
    title: finalTitle,
    description: terminal ? fmt.dateTime(order.updatedAt) : isSell ? t('portalB.orders.sellConfirmHint') : t('portalB.orders.confirmHint'),
    status: order.status === 'confirmed' ? 'done' : order.status === 'rejected' || order.status === 'cancelled' ? 'error' : 'upcoming',
    content: order.adminNote && terminal ? <p className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs text-text-2">{t('portalB.orders.note')}: {order.adminNote}</p> : undefined,
  });

  return <Stepper orientation="vertical" steps={steps} size="sm" />;
}
