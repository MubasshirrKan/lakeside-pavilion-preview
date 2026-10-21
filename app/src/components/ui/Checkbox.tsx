import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Field } from './Field';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  indeterminate?: boolean;
  wrapperClassName?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, error, indeterminate, className, wrapperClassName, id, required, ...rest },
  ref,
) {
  return (
    <Field inline label={label} hint={hint} error={error} required={required} className={wrapperClassName} id={id}>
      {({ id, describedBy, invalid }) => (
        <span className="relative inline-flex size-5 shrink-0 items-center justify-center mt-px">
          <input
            ref={(el) => {
              if (el) el.indeterminate = !!indeterminate;
              if (typeof ref === 'function') ref(el);
              else if (ref) ref.current = el;
            }}
            id={id}
            type="checkbox"
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            required={required}
            className={cn(
              'peer size-5 appearance-none rounded-xs border border-line-strong bg-surface cursor-pointer transition-colors',
              'checked:bg-brand checked:border-brand indeterminate:bg-brand indeterminate:border-brand',
              'focus-visible:outline-none focus-visible:shadow-focus disabled:opacity-50 disabled:cursor-not-allowed',
              invalid && 'border-danger',
              className,
            )}
            {...rest}
          />
          <Check className="pointer-events-none absolute size-3.5 text-on-brand opacity-0 peer-checked:opacity-100" strokeWidth={3} aria-hidden />
          <Minus className="pointer-events-none absolute size-3.5 text-on-brand opacity-0 peer-indeterminate:opacity-100" strokeWidth={3} aria-hidden />
        </span>
      )}
    </Field>
  );
});
