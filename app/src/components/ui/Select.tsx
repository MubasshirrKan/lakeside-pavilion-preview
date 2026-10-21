import { forwardRef, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Field, controlBase, controlSize, type ControlSize } from './Field';

export interface SelectOption<V extends string = string> {
  value: V;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps<V extends string = string> extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange' | 'value'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  size?: ControlSize;
  options: SelectOption<V>[];
  placeholder?: string;
  value?: V | '';
  onChange?: (value: V) => void;
  optionalText?: string;
  wrapperClassName?: string;
}

function SelectInner<V extends string = string>(
  { label, hint, error, size = 'md', options, placeholder, value, onChange, optionalText, required, className, wrapperClassName, id, ...rest }: SelectProps<V>,
  ref: React.ForwardedRef<HTMLSelectElement>,
) {
  return (
    <Field label={label} hint={hint} error={error} required={required} optionalText={optionalText} className={wrapperClassName} id={id}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <select
            ref={ref}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            required={required}
            value={value ?? ''}
            onChange={(e) => onChange?.(e.target.value as V)}
            className={cn(controlBase, controlSize[size], 'appearance-none pr-9 cursor-pointer', value === '' && 'text-text-3', className)}
            {...rest}
          >
            {placeholder !== undefined && (
              <option value="" disabled={required}>
                {placeholder}
              </option>
            )}
            {options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {typeof o.label === 'string' ? o.label : String(o.value)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
        </div>
      )}
    </Field>
  );
}

export const Select = forwardRef(SelectInner) as <V extends string = string>(
  props: SelectProps<V> & { ref?: React.ForwardedRef<HTMLSelectElement> },
) => ReturnType<typeof SelectInner>;
