import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import type { User } from '@/data/types';

/** Every wizard step gets the live user and navigation callbacks. */
export interface StepProps {
  user: User;
  onNext: () => void;
  onBack?: () => void;
}

export interface StepShellProps {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  onBack?: () => void;
  onSubmit: () => void | Promise<void>;
  nextLabel?: ReactNode;
  nextDisabled?: boolean;
  loading?: boolean;
  /** Shown left of the buttons (e.g. "Saved 2 min ago"). */
  footerNote?: ReactNode;
  /** Extra button rendered between back and continue (e.g. "Skip"). */
  secondary?: ReactNode;
  savedHint?: boolean;
}

export function StepShell({ title, description, children, onBack, onSubmit, nextLabel, nextDisabled, loading, footerNote, secondary, savedHint = true }: StepShellProps) {
  const { t } = useT();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight text-text">{title}</h2>
        {description && <p className="mt-1 text-sm text-text-3">{description}</p>}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-text-3">
          {footerNote ?? (savedHint && (
            <>
              <Save className="size-3.5" aria-hidden />
              {t('portalA.kyc.autoSaved')}
            </>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:justify-end">
          {onBack && (
            <Button type="button" variant="ghost" icon={<ArrowLeft />} onClick={onBack} disabled={loading}>
              {t('common.back')}
            </Button>
          )}
          {secondary}
          <Button type="submit" iconRight={<ArrowRight />} loading={loading} disabled={nextDisabled} className="flex-1 sm:flex-none">
            {nextLabel ?? t('common.continue')}
          </Button>
        </div>
      </div>
    </form>
  );
}
