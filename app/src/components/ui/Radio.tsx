import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface RadioOption<V extends string = string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  icon?: ReactNode;
}

export interface RadioGroupProps<V extends string = string> {
  name?: string;
  value: V | undefined;
  onChange: (value: V) => void;
  options: RadioOption<V>[];
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** 'list' = stacked rows; 'cards' = selectable boxes; 'inline' = horizontal */
  variant?: 'list' | 'cards' | 'inline';
  className?: string;
  disabled?: boolean;
}

export function RadioGroup<V extends string = string>({
  name,
  value,
  onChange,
  options,
  label,
  hint,
  error,
  variant = 'list',
  className,
  disabled,
}: RadioGroupProps<V>) {
  const auto = useId();
  const groupName = name ?? `rg-${auto}`;
  const labelId = `${groupName}-label`;

  return (
    <fieldset className={cn('min-w-0', className)} aria-labelledby={label ? labelId : undefined} aria-invalid={!!error || undefined}>
      {label && (
        <legend id={labelId} className="text-sm font-medium text-text mb-2">
          {label}
        </legend>
      )}
      <div className={cn(variant === 'inline' ? 'flex flex-wrap gap-x-5 gap-y-2' : variant === 'cards' ? 'grid gap-2 sm:grid-cols-2' : 'flex flex-col gap-2.5')}>
        {options.map((o) => {
          const id = `${groupName}-${o.value}`;
          const checked = value === o.value;
          const isDisabled = disabled || o.disabled;
          return (
            <label
              key={o.value}
              htmlFor={id}
              className={cn(
                'group flex items-start gap-2.5 cursor-pointer select-none',
                variant === 'cards' &&
                  cn(
                    'rounded-md border p-3 transition-colors',
                    checked ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong bg-surface',
                  ),
                isDisabled && 'opacity-50 cursor-not-allowed',
              )}
            >
              <span className="relative mt-px inline-flex size-5 shrink-0 items-center justify-center">
                <input
                  id={id}
                  type="radio"
                  name={groupName}
                  value={o.value}
                  checked={checked}
                  disabled={isDisabled}
                  onChange={() => onChange(o.value)}
                  className={cn(
                    'peer size-5 appearance-none rounded-full border border-line-strong bg-surface cursor-pointer transition-colors',
                    'checked:border-brand checked:border-[6px] focus-visible:outline-none focus-visible:shadow-focus',
                    'disabled:cursor-not-allowed',
                  )}
                />
              </span>
              <span className="flex min-w-0 flex-1 items-start gap-2">
                {o.icon && <span className="inline-flex text-text-2 [&>svg]:size-5" aria-hidden>{o.icon}</span>}
                <span className="flex flex-col">
                  <span className="text-sm text-text leading-5">{o.label}</span>
                  {o.description && <span className="text-xs text-text-3">{o.description}</span>}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {hint && !error && <p className="mt-1.5 text-xs text-text-3">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
