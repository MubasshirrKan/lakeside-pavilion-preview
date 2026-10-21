import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from './Button';
import { useFocusTrap, useLockBodyScroll } from './overlay';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  side?: 'left' | 'right' | 'bottom';
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Width for left/right, height for bottom */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  bodyClassName?: string;
  hideClose?: boolean;
  dismissible?: boolean;
}

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-lg', xl: 'sm:max-w-2xl' } as const;
const heights = { sm: 'max-h-[40svh]', md: 'max-h-[60svh]', lg: 'max-h-[80svh]', xl: 'max-h-[92svh]' } as const;

export function Drawer({ open, onClose, side = 'right', title, description, children, footer, size = 'md', className, bodyClassName, hideClose, dismissible = true }: DrawerProps) {
  const { t } = useT();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useLockBodyScroll(open);
  useFocusTrap(ref, open, onClose);
  if (!open) return null;

  const placement =
    side === 'right'
      ? cn('inset-y-0 right-0 h-full w-full', widths[size], 'lp-slide-right')
      : side === 'left'
        ? cn('inset-y-0 left-0 h-full w-full', widths[size], 'lp-slide-left')
        : cn('inset-x-0 bottom-0 w-full rounded-t-xl', heights[size], 'lp-slide-up');

  return createPortal(
    <div
      className="fixed inset-0 z-[70]"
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
        tabIndex={-1}
        className={cn('absolute flex flex-col bg-surface shadow-lg border-line', side === 'right' && 'border-l', side === 'left' && 'border-r', side === 'bottom' && 'border-t', placement, className)}
      >
        {side === 'bottom' && <span aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-pill bg-line-strong" />}
        {(title || !hideClose) && (
          <div className="flex items-start gap-3 px-5 pt-4 pb-3 border-b border-line">
            <div className="min-w-0 flex-1">
              {title && (
                <h2 id={`${id}-title`} className="font-display text-lg font-semibold leading-snug text-text">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-sm text-text-3">{description}</p>}
            </div>
            {!hideClose && <Button variant="ghost" size="sm" iconOnly aria-label={t('common.close')} onClick={onClose} icon={<X />} className="-mr-2" />}
          </div>
        )}
        <div className={cn('flex-1 overflow-y-auto scroll-thin px-5 py-4', bodyClassName)}>{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
