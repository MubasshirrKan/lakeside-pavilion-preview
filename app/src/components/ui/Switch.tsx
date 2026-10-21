import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  size?: 'sm' | 'md';
  id?: string;
  className?: string;
  /** Put label on the left, switch on the right (settings rows) */
  labelFirst?: boolean;
  name?: string;
}

export function Switch({ checked, onChange, label, description, disabled, size = 'md', id: idProp, className, labelFirst, name }: SwitchProps) {
  const auto = useId();
  const id = idProp ?? `sw-${auto}`;
  const dims = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const knob = size === 'sm' ? 'size-4 translate-x-0.5 peer-checked:translate-x-[18px]' : 'size-5 translate-x-0.5 peer-checked:translate-x-[22px]';

  const control = (
    <span className={cn('relative inline-flex shrink-0 items-center', dims)}>
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className={cn(
          'peer absolute inset-0 appearance-none rounded-pill border border-line-strong bg-surface-3 cursor-pointer transition-colors',
          'checked:bg-brand checked:border-brand focus-visible:outline-none focus-visible:shadow-focus',
          'disabled:opacity-50 disabled:cursor-not-allowed',
        )}
      />
      <span
        aria-hidden
        className={cn('pointer-events-none absolute rounded-full bg-white shadow-sm transition-transform duration-200', knob)}
      />
    </span>
  );

  return (
    <div className={cn('flex items-start gap-3', labelFirst && 'flex-row-reverse justify-between', className)}>
      {control}
      {(label || description) && (
        <label htmlFor={id} className="flex flex-col gap-0.5 cursor-pointer select-none">
          {label && <span className="text-sm font-medium text-text leading-5">{label}</span>}
          {description && <span className="text-xs text-text-3">{description}</span>}
        </label>
      )}
    </div>
  );
}
