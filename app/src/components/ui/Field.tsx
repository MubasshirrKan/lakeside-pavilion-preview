import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  optionalText?: string;
  className?: string;
  /** Render label after the control (checkbox/switch) */
  inline?: boolean;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
  id?: string;
}

/** Shared label / hint / error wrapper for form controls. */
export function Field({ label, hint, error, required, optionalText, className, inline, children, id: idProp }: FieldProps) {
  const auto = useId();
  const id = idProp ?? `f-${auto}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(' ') || undefined;

  if (inline) {
    return (
      <div className={cn('flex flex-col gap-1', className)}>
        <div className="flex items-start gap-2.5">
          {children({ id, describedBy, invalid: !!error })}
          {label && (
            <label htmlFor={id} className="text-sm text-text leading-5 select-none cursor-pointer">
              {label}
              {required && <span className="text-danger ml-0.5" aria-hidden>*</span>}
            </label>
          )}
        </div>
        {hint && !error && (
          <p id={hintId} className="text-xs text-text-3 pl-7">
            {hint}
          </p>
        )}
        {error && (
          <p id={errId} role="alert" className="text-xs text-danger pl-7">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-text">
          <span>
            {label}
            {required && <span className="text-danger ml-0.5" aria-hidden>*</span>}
          </span>
          {!required && optionalText && <span className="text-xs font-normal text-text-3">{optionalText}</span>}
        </label>
      )}
      {children({ id, describedBy, invalid: !!error })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-text-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const controlBase =
  'w-full bg-surface text-text placeholder:text-text-3 border border-line-strong rounded-md transition-[border-color,box-shadow] duration-150 ' +
  'focus:outline-none focus:border-line-focus focus:shadow-focus disabled:bg-surface-2 disabled:text-text-disabled disabled:cursor-not-allowed ' +
  'aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_3px_var(--danger-soft)]';

export const controlSize = {
  sm: 'h-8 px-2.5 text-sm',
  md: 'h-10 px-3 text-sm',
  lg: 'h-12 px-4 text-base',
} as const;

export type ControlSize = keyof typeof controlSize;
