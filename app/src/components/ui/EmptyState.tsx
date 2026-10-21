import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';

export interface EmptyStateProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function EmptyState({ title, description, icon, action, secondaryAction, size = 'md', className }: EmptyStateProps) {
  const { t } = useT();
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-lg border border-dashed border-line bg-surface-2/60',
        size === 'sm' ? 'px-4 py-8 gap-2' : size === 'lg' ? 'px-6 py-20 gap-4' : 'px-6 py-14 gap-3',
        className,
      )}
    >
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full bg-surface text-brand border border-line shadow-xs',
          size === 'sm' ? 'size-10 [&>svg]:size-5' : 'size-14 [&>svg]:size-6',
        )}
        aria-hidden
      >
        {icon ?? <Inbox />}
      </span>
      <div className="max-w-sm">
        <h3 className={cn('font-display font-semibold text-text', size === 'sm' ? 'text-sm' : 'text-md')}>{title ?? t('common.noResults')}</h3>
        <p className={cn('mt-1 text-text-3', size === 'sm' ? 'text-xs' : 'text-sm')}>{description ?? t('common.noResultsHint')}</p>
      </div>
      {(action || secondaryAction) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
