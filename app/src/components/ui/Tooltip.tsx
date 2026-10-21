import { cloneElement, isValidElement, useId, useState, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  delay?: number;
}

/** Lightweight CSS-positioned tooltip; shows on hover and keyboard focus. */
export function Tooltip({ content, children, side = 'top', className, delay = 150 }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [timer, setTimer] = useState<number | null>(null);

  const show = () => {
    if (timer) window.clearTimeout(timer);
    setTimer(window.setTimeout(() => setOpen(true), delay));
  };
  const hide = () => {
    if (timer) window.clearTimeout(timer);
    setOpen(false);
  };

  if (!isValidElement(children)) return children;
  const childProps = children.props as Record<string, unknown>;
  const trigger = cloneElement(children as ReactElement<Record<string, unknown>>, {
    'aria-describedby': open ? id : undefined,
    onMouseEnter: (e: unknown) => {
      (childProps.onMouseEnter as ((e: unknown) => void) | undefined)?.(e);
      show();
    },
    onMouseLeave: (e: unknown) => {
      (childProps.onMouseLeave as ((e: unknown) => void) | undefined)?.(e);
      hide();
    },
    onFocus: (e: unknown) => {
      (childProps.onFocus as ((e: unknown) => void) | undefined)?.(e);
      show();
    },
    onBlur: (e: unknown) => {
      (childProps.onBlur as ((e: unknown) => void) | undefined)?.(e);
      hide();
    },
  });

  const pos = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }[side];

  return (
    <span className="relative inline-flex" onKeyDown={(e) => e.key === 'Escape' && hide()}>
      {trigger}
      {open && (
        <span
          role="tooltip"
          id={id}
          className={cn(
            'pointer-events-none absolute z-50 whitespace-nowrap rounded-sm bg-surface-inverse px-2.5 py-1.5 text-xs text-text-inverse shadow-md lp-fade-up',
            pos,
            className,
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
