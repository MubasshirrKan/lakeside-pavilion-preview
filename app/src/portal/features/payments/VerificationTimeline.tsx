import { Stepper, type StepperStep } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { settingsOf, usePlatform, type Payment } from '@/data';
import { paymentChannels, useFmt } from '@/portal/lib/dataAdapterB';

/** Submitted → Finance review (maker/checker) → Verified / Rejected, with an ETA. */
export function VerificationTimeline({ payment }: { payment: Payment }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const threshold = settingsOf(s).makerCheckerThreshold;
  const needsChecker = payment.amount >= threshold;
  const eta = new Date(new Date(payment.submittedAt).getTime() + paymentChannels(s)[payment.method].etaHours * 3_600_000).toISOString();
  const pending = payment.status === 'awaiting_verification';
  const steps: StepperStep[] = [
    { id: 'submitted', title: t('portalB.payments.stepSubmitted'), description: fmt.dateTime(payment.submittedAt), status: 'done' },
    {
      id: 'review',
      title: needsChecker ? t('portalB.payments.stepReviewMakerChecker') : t('portalB.payments.stepReview'),
      description: pending ? (payment.verifiedBy && needsChecker ? t('portalB.payments.makerDone') : t('portalB.payments.etaBy', { date: fmt.dateTime(eta) })) : fmt.dateTime(payment.verifiedAt),
      status: pending ? 'waiting' : 'done',
    },
    {
      id: 'final',
      title: payment.status === 'rejected' ? t('status.rejected') : payment.status === 'refunded' ? t('status.refunded') : t('status.verified'),
      description: pending ? t('portalB.payments.finalHint') : fmt.dateTime(payment.verifiedAt),
      status: pending ? 'upcoming' : payment.status === 'rejected' ? 'error' : 'done',
      content: !pending && payment.note ? <p className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs text-text-2">{t('portalB.payments.adminNote')}: {payment.note}</p> : undefined,
    },
  ];
  return <Stepper orientation="vertical" steps={steps} size="sm" />;
}
