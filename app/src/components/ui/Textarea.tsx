import { forwardRef, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Field, controlBase } from './Field';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optionalText?: string;
  wrapperClassName?: string;
  showCount?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, optionalText, required, className, wrapperClassName, id, rows = 4, showCount, maxLength, value, ...rest },
  ref,
) {
  const count = typeof value === 'string' ? value.length : undefined;
  const hintNode =
    showCount && maxLength !== undefined ? (
      <span className="flex justify-between gap-2">
        <span>{hint}</span>
        <span className="tabular">
          {count ?? 0}/{maxLength}
        </span>
      </span>
    ) : (
      hint
    );
  return (
    <Field label={label} hint={hintNode} error={error} required={required} optionalText={optionalText} className={wrapperClassName} id={id}>
      {({ id, describedBy, invalid }) => (
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          maxLength={maxLength}
          value={value}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required={required}
          className={cn(controlBase, 'px-3 py-2.5 text-sm leading-relaxed resize-y min-h-20', className)}
          {...rest}
        />
      )}
    </Field>
  );
});
