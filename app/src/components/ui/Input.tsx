import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Field, controlBase, controlSize, type ControlSize } from './Field';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  size?: ControlSize;
  leading?: ReactNode;
  trailing?: ReactNode;
  optionalText?: string;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, size = 'md', leading, trailing, optionalText, required, className, wrapperClassName, id, ...rest },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} required={required} optionalText={optionalText} className={wrapperClassName} id={id}>
      {({ id, describedBy, invalid }) => (
        <div className="relative flex items-center">
          {leading && (
            <span className="pointer-events-none absolute left-3 inline-flex text-text-3 [&>svg]:size-4" aria-hidden>
              {leading}
            </span>
          )}
          <input
            ref={ref}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            required={required}
            className={cn(controlBase, controlSize[size], leading && 'pl-9', trailing && 'pr-9', className)}
            {...rest}
          />
          {trailing && (
            <span className="absolute right-2.5 inline-flex items-center text-text-3 [&>svg]:size-4">{trailing}</span>
          )}
        </div>
      )}
    </Field>
  );
});
