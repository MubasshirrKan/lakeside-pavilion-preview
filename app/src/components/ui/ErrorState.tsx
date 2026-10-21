import type { ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: ReactNode;
  description?: ReactNode;
  error?: unknown;
  onRetry?: () => void;
  retryLabel?: ReactNode;
  action?: ReactNode;
  size?: 'sm' | 'md';
  className?: string;
  showDetails?: boolean;
}

export function ErrorState({ title, description, error, onRetry, retryLabel, action, size = 'md', className, showDetails }: ErrorStateProps) {
  const { t } = useT();
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-lg border border-danger/30 bg-danger-soft/50',
        size === 'sm' ? 'px-4 py-8 gap-2' : 'px-6 py-14 gap-3',
        className,
      )}
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface text-danger border border-danger/30 [&>svg]:size-6" aria-hidden>
        <AlertTriangle />
      </span>
      <div className="max-w-sm">
        <h3 className="font-display text-md font-semibold text-text">{title ?? t('common.errorTitle')}</h3>
        <p className="mt-1 text-sm text-text-3">{description ?? t('common.errorHint')}</p>
        {showDetails && message && <pre className="mt-3 max-w-full overflow-auto rounded-sm bg-surface p-2 text-left text-2xs text-text-2 font-mono">{message}</pre>}
      </div>
      {(onRetry || action) && (
        <div className="mt-1 flex items-center gap-2">
          {onRetry && (
            <Button variant="secondary" size="sm" icon={<RotateCcw />} onClick={onRetry}>
              {retryLabel ?? t('common.retry')}
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
