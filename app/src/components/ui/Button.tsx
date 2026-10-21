import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'link';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Leading icon */
  icon?: ReactNode;
  /** Trailing icon */
  iconRight?: ReactNode;
  /** Square icon-only button; pass aria-label */
  iconOnly?: boolean;
  fullWidth?: boolean;
}

const variantClass: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-on-brand border border-transparent hover:bg-brand-hover shadow-xs active:translate-y-px',
  secondary:
    'bg-surface text-text border border-line-strong hover:bg-surface-2 hover:border-line-strong shadow-xs active:translate-y-px',
  ghost: 'bg-transparent text-text-2 border border-transparent hover:bg-surface-2 hover:text-text',
  danger: 'bg-danger text-white border border-transparent hover:brightness-95 shadow-xs active:translate-y-px',
  accent:
    'bg-accent text-white border border-transparent hover:bg-accent-hover shadow-xs active:translate-y-px',
  link: 'bg-transparent text-link border border-transparent hover:underline underline-offset-4 px-0',
};

const sizeClass: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-xs',
  sm: 'h-8 px-3 text-sm gap-1.5 rounded-sm',
  md: 'h-10 px-4 text-sm gap-2 rounded-md',
  lg: 'h-12 px-5 text-base gap-2 rounded-lg',
};

const iconOnlySize: Record<ButtonSize, string> = {
  xs: 'h-7 w-7 p-0',
  sm: 'h-8 w-8 p-0',
  md: 'h-10 w-10 p-0',
  lg: 'h-12 w-12 p-0',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    iconRight,
    iconOnly = false,
    fullWidth = false,
    className,
    children,
    disabled,
    type = 'button',
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap select-none',
        'transition-[background-color,border-color,color,transform,box-shadow] duration-150',
        'focus-visible:outline-none focus-visible:shadow-focus',
        'disabled:opacity-55 disabled:pointer-events-none',
        variantClass[variant],
        sizeClass[size],
        iconOnly && iconOnlySize[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        icon && <span className="inline-flex shrink-0 [&>svg]:size-4" aria-hidden>{icon}</span>
      )}
      {!iconOnly && children}
      {iconOnly && !loading && !icon && children}
      {!loading && iconRight && (
        <span className="inline-flex shrink-0 [&>svg]:size-4" aria-hidden>
          {iconRight}
        </span>
      )}
    </button>
  );
});
