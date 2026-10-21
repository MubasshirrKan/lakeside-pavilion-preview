import type { ReactNode } from 'react';
import { AlertCircle, Check, Clock, Lock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { toBanglaDigits } from '@/i18n/digits';

export type StepperStatus = 'done' | 'current' | 'upcoming' | 'blocked' | 'waiting' | 'error';

export interface StepperStep {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  status: StepperStatus;
  /** Extra content under the description (vertical only) */
  content?: ReactNode;
  meta?: ReactNode;
}

export interface StepperProps {
  steps: StepperStep[];
  orientation?: 'horizontal' | 'vertical';
  onStepClick?: (step: StepperStep, index: number) => void;
  className?: string;
  size?: 'sm' | 'md';
  /** Show "Step n of total" eyebrow (horizontal, mobile) */
  showCounter?: boolean;
  /** Horizontal label mode: 'all' (default) or 'current' — only the current step shows its title; others expose it as a tooltip. Use 'current' for long wizards so labels never collide. */
  labels?: 'all' | 'current';
}

function StepIcon({ status, index, size }: { status: StepperStatus; index: number; size: 'sm' | 'md' }) {
  const { lang } = useT();
  const dim = size === 'sm' ? 'size-6 text-2xs [&>svg]:size-3' : 'size-8 text-xs [&>svg]:size-4';
  const base = cn('inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tabular transition-colors', dim);
  const num = lang === 'bn' ? toBanglaDigits(String(index + 1)) : String(index + 1);
  switch (status) {
    case 'done':
      return <span className={cn(base, 'border-brand bg-brand text-on-brand')}><Check strokeWidth={3} /></span>;
    case 'current':
      return <span className={cn(base, 'border-brand bg-surface text-brand ring-4 ring-brand-soft')}>{num}</span>;
    case 'blocked':
      return <span className={cn(base, 'border-line bg-surface-2 text-text-3')}><Lock /></span>;
    case 'waiting':
      return <span className={cn(base, 'border-warn bg-warn-soft text-warn')}><Clock /></span>;
    case 'error':
      return <span className={cn(base, 'border-danger bg-danger-soft text-danger')}><AlertCircle /></span>;
    default:
      return <span className={cn(base, 'border-line bg-surface text-text-3')}>{num}</span>;
  }
}

export function Stepper({ steps, orientation = 'horizontal', onStepClick, className, size = 'md', showCounter = true, labels = 'all' }: StepperProps) {
  const { t } = useT();
  const currentIdx = Math.max(0, steps.findIndex((s) => s.status === 'current'));

  if (orientation === 'vertical') {
    return (
      <ol className={cn('flex flex-col', className)}>
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const clickable = !!onStepClick && s.status !== 'blocked';
          return (
            <li key={s.id} className="relative flex gap-3">
              <div className="flex flex-col items-center">
                <StepIcon status={s.status} index={i} size={size} />
                {!last && <span className={cn('w-px flex-1 my-1', s.status === 'done' ? 'bg-brand' : 'bg-line')} aria-hidden />}
              </div>
              <div className={cn('min-w-0 flex-1', last ? 'pb-0' : 'pb-6')}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  {clickable ? (
                    <button type="button" onClick={() => onStepClick?.(s, i)} className={cn('text-left text-sm font-medium rounded-xs hover:underline underline-offset-2 focus-visible:outline-none focus-visible:shadow-focus', s.status === 'current' ? 'text-text' : 'text-text-2')} aria-current={s.status === 'current' ? 'step' : undefined}>
                      {s.title}
                    </button>
                  ) : (
                    <span className={cn('text-sm font-medium', s.status === 'current' ? 'text-text' : s.status === 'upcoming' || s.status === 'blocked' ? 'text-text-3' : 'text-text-2')} aria-current={s.status === 'current' ? 'step' : undefined}>
                      {s.title}
                    </span>
                  )}
                  {s.meta && <span className="text-xs text-text-3">{s.meta}</span>}
                </div>
                {s.description && <p className="mt-0.5 text-xs text-text-3">{s.description}</p>}
                {s.content && <div className="mt-3">{s.content}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className={className}>
      {showCounter && (
        <p className="mb-2 text-xs text-text-3 sm:hidden">
          {t('common.stepOf', { n: currentIdx + 1, total: steps.length })}: <span className="font-medium text-text">{steps[currentIdx]?.title}</span>
        </p>
      )}
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const clickable = !!onStepClick && s.status !== 'blocked';
          return (
            <li key={s.id} className={cn('flex min-w-0 items-start', !last && 'flex-1')}>
              <div className="flex min-w-0 flex-col items-center sm:items-start">
                {clickable ? (
                  <button type="button" onClick={() => onStepClick?.(s, i)} className="flex items-center gap-2 rounded-xs focus-visible:outline-none focus-visible:shadow-focus" aria-current={s.status === 'current' ? 'step' : undefined} title={labels === 'current' && s.status !== 'current' && typeof s.title === 'string' ? s.title : undefined} aria-label={labels === 'current' && s.status !== 'current' && typeof s.title === 'string' ? s.title : undefined}>
                    <StepIcon status={s.status} index={i} size={size} />
                    {(labels === 'all' || s.status === 'current') && <span className={cn('hidden sm:inline text-sm font-medium whitespace-nowrap', s.status === 'current' ? 'text-text' : 'text-text-2')}>{s.title}</span>}
                  </button>
                ) : (
                  <div className="flex items-center gap-2" aria-current={s.status === 'current' ? 'step' : undefined} title={labels === 'current' && s.status !== 'current' && typeof s.title === 'string' ? s.title : undefined}>
                    <StepIcon status={s.status} index={i} size={size} />
                    {(labels === 'all' || s.status === 'current') && <span className={cn('hidden sm:inline text-sm font-medium whitespace-nowrap', s.status === 'current' ? 'text-text' : s.status === 'upcoming' || s.status === 'blocked' ? 'text-text-3' : 'text-text-2')}>{s.title}</span>}
                  </div>
                )}
                {s.description && <p className="mt-1 hidden text-xs text-text-3 sm:block sm:pl-10">{s.description}</p>}
              </div>
              {!last && <span className={cn('mx-2 mt-4 h-px flex-1 sm:mx-3', s.status === 'done' ? 'bg-brand' : 'bg-line', size === 'sm' && 'mt-3')} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
