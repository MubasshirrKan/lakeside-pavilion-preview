import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, FileEdit, ShieldCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Stepper, type StepperStep } from '@/components/ui/Stepper';
import { useT } from '@/i18n/useT';
import { format } from '@/data';
import type { User } from '@/data/types';
import { appPath } from '@/lib/config';

export interface SubmittedScreenProps {
  user: User;
  onEdit?: () => void;
}

export function SubmittedScreen({ user, onEdit }: SubmittedScreenProps) {
  const { t, lang } = useT();
  const k = user.kyc;
  const status = k.status;
  const decided = status === 'approved' || status === 'needs_changes' || status === 'rejected';

  const steps: StepperStep[] = [
    { id: 'submitted', title: t('status.submitted'), description: k.submittedAt ? format.dateTime(k.submittedAt, lang) : undefined, status: 'done' },
    { id: 'review', title: t('status.under_review'), description: status === 'submitted' ? t('portalA.kyc.submitted.queued') : status === 'under_review' ? t('portalA.kyc.submitted.reviewing') : undefined, status: status === 'submitted' ? 'current' : status === 'under_review' ? 'current' : 'done' },
    {
      id: 'decision',
      title: status === 'approved' ? t('status.approved') : status === 'needs_changes' ? t('status.needs_changes') : status === 'rejected' ? t('status.rejected') : t('portalA.kyc.submitted.decision'),
      description: decided && k.reviewedAt ? format.dateTime(k.reviewedAt, lang) : undefined,
      status: status === 'approved' ? 'done' : status === 'needs_changes' ? 'waiting' : status === 'rejected' ? 'error' : 'upcoming',
    },
  ];

  const Icon = status === 'approved' ? CheckCircle2 : status === 'rejected' ? XCircle : status === 'needs_changes' ? FileEdit : Clock;
  const tone: 'success' | 'danger' | 'warn' | 'info' = status === 'approved' ? 'success' : status === 'rejected' ? 'danger' : status === 'needs_changes' ? 'warn' : 'info';
  const toneClass = { success: 'bg-success-soft text-success', danger: 'bg-danger-soft text-danger', warn: 'bg-warn-soft text-warn', info: 'bg-info-soft text-info' }[tone];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-4">
        <span className={`inline-flex size-12 shrink-0 items-center justify-center rounded-full ${toneClass}`}>
          <Icon className="size-6" />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-text">{t(`portalA.kyc.submitted.title.${status}`)}</h2>
          <p className="mt-1 text-sm text-text-3">{t(`portalA.kyc.submitted.desc.${status}`)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={tone as never}>{t(`status.${status}`)}</Badge>
            {k.level > 0 && <Badge tone="neutral">{t(k.level === 2 ? 'kyc.level2' : 'kyc.level1')}</Badge>}
            {user.registrationStatus !== 'approved' && <Badge tone="neutral">{t('portalA.kyc.submitted.registrationPending')}</Badge>}
          </div>
        </div>
      </div>

      <Stepper steps={steps} orientation="vertical" showCounter={false} />

      {(status === 'needs_changes' || status === 'rejected') && k.reviewNote && (
        <div className="rounded-lg border border-warn/40 bg-warn-soft p-4 text-sm">
          <p className="font-medium text-text">{t('kyc.reviewNote')}</p>
          <p className="mt-1 text-text-2">{k.reviewNote}</p>
          {k.documents.some((d) => d.status === 'rejected') && (
            <ul className="mt-2 list-inside list-disc text-xs text-text-2">
              {k.documents
                .filter((d) => d.status === 'rejected')
                .map((d) => (
                  <li key={d.id}>
                    {t(`portalA.kyc.docKind.${d.kind}`)}
                    {d.note ? ` — ${d.note}` : ''}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      <div className="rounded-lg border border-line bg-surface-2/50 p-4">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-text">
          <ShieldCheck className="size-4 text-brand" /> {t('portalA.kyc.submitted.nextTitle')}
        </p>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-text-2">
          <li>{t('portalA.kyc.submitted.next1')}</li>
          <li>{t('portalA.kyc.submitted.next2')}</li>
          <li>{t('portalA.kyc.submitted.next3')}</li>
        </ol>
        <p className="mt-3 text-xs text-text-3">{t('kyc.noTradingUntilApproved')}</p>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {status === 'needs_changes' && onEdit && (
          <Button variant="secondary" icon={<FileEdit />} onClick={onEdit}>
            {t('portalA.kyc.submitted.updateResubmit')}
          </Button>
        )}
        {status === 'rejected' ? (
          <Button variant="secondary" onClick={() => (window.location.href = appPath('/contact'))}>
            {t('nav.contact')}
          </Button>
        ) : null}
        <Link to="/" className="hover:no-underline">
          <Button iconRight={<ArrowRight />} fullWidth>
            {t('portalA.kyc.submitted.goDashboard')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
