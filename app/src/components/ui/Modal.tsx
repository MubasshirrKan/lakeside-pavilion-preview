import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from './Button';
import { useFocusTrap, useLockBodyScroll } from './overlay';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** Click on the backdrop closes (default true) */
  dismissible?: boolean;
  hideClose?: boolean;
  className?: string;
  bodyClassName?: string;
  tone?: 'default' | 'danger';
}

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl', full: 'sm:max-w-[min(96vw,1400px)]' } as const;

export function Modal({ open, onClose, title, description, children, footer, size = 'md', dismissible = true, hideClose, className, bodyClassName, tone = 'default' }: ModalProps) {
  const { t } = useT();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useLockBodyScroll(open);
  useFocusTrap(ref, open, onClose);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center p-0 sm:p-4"
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-0 bg-overlay backdrop-blur-[2px]" aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${id}-title` : undefined}
        aria-describedby={description ? `${id}-desc` : undefined}
        tabIndex={-1}
        className={cn(
          'relative flex w-full max-h-[92svh] flex-col bg-surface shadow-lg border border-line',
          'rounded-t-xl sm:rounded-xl lp-slide-up sm:lp-fade-up',
          widths[size],
          className,
        )}
      >
        {(title || !hideClose) && (
          <div className={cn('flex items-start gap-3 px-5 pt-5 pb-3', tone === 'danger' && 'text-danger')}>
            <div className="min-w-0 flex-1">
              {title && (
                <h2 id={`${id}-title`} className="font-display text-lg font-semibold leading-snug text-text">
                  {title}
                </h2>
              )}
              {description && (
                <p id={`${id}-desc`} className="mt-1 text-sm text-text-3">
                  {description}
                </p>
              )}
            </div>
            {!hideClose && <Button variant="ghost" size="sm" iconOnly aria-label={t('common.close')} onClick={onClose} icon={<X />} className="-mr-2 -mt-1" />}
          </div>
        )}
        <div className={cn('flex-1 overflow-y-auto scroll-thin px-5 py-2', bodyClassName)}>{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Convenience confirm dialog. */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  danger?: boolean;
  loading?: boolean;
}) {
  const { t } = useT();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      tone={danger ? 'danger' : 'default'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} data-autofocus>
            {confirmLabel ?? t('common.confirm')}
          </Button>
        </>
      }
    />
  );
}
