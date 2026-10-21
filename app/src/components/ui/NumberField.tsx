import { forwardRef, useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { toLatinDigits } from '@/i18n/digits';
import type { Currency } from '@/data/types';
import { Field, controlBase, controlSize, type ControlSize } from './Field';
import { CURRENCY_SYMBOL, formatNumber } from './money';

export interface NumberFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange' | 'value' | 'type' | 'min' | 'max' | 'step' | 'prefix'> {
  value: number | null;
  onChange: (value: number | null) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  size?: ControlSize;
  /** Show currency symbol and BDT lakh/crore grouping */
  currency?: Currency;
  /** Allow decimals (default false for BDT amounts) */
  decimals?: boolean;
  min?: number;
  max?: number;
  step?: number;
  /** Show +/- stepper buttons */
  stepper?: boolean;
  suffix?: ReactNode;
  prefix?: ReactNode;
  optionalText?: string;
  wrapperClassName?: string;
}

function parse(raw: string, decimals: boolean): number | null {
  const cleaned = toLatinDigits(raw).replace(/[^\d.-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const n = decimals ? parseFloat(cleaned) : parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : null;
}

/** Numeric input with BDT/USD grouping on blur, Bangla digit input tolerance and optional stepper. */
export const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(function NumberField(
  { value, onChange, label, hint, error, size = 'md', currency, decimals = false, min, max, step = 1, stepper, suffix, prefix, optionalText, required, className, wrapperClassName, id, disabled, ...rest },
  ref,
) {
  const { lang } = useT();
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState('');

  const display = (v: number | null) => (v === null ? '' : focused ? String(v) : formatNumber(v, { currency: currency ?? 'USD', decimals, lang }));

  useEffect(() => {
    if (!focused) setText(display(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused, lang, currency]);

  const clamp = (n: number | null) => {
    if (n === null) return null;
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return v;
  };

  const commit = (raw: string) => {
    const n = clamp(parse(raw, decimals));
    onChange(n);
  };

  const bump = (dir: 1 | -1) => {
    const base = value ?? (min ?? 0);
    const next = clamp(+(base + dir * step).toFixed(decimals ? 2 : 0));
    onChange(next);
  };

  const symbol = currency ? CURRENCY_SYMBOL[currency] : undefined;

  return (
    <Field label={label} hint={hint} error={error} required={required} optionalText={optionalText} className={wrapperClassName} id={id}>
      {({ id, describedBy, invalid }) => (
        <div className="flex items-stretch gap-1.5">
          {stepper && (
            <button type="button" onClick={() => bump(-1)} disabled={disabled || (min !== undefined && value !== null && value <= min)} aria-label="Decrease" className={cn('inline-flex shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-text-2 hover:bg-surface-2 disabled:opacity-40 focus-visible:outline-none focus-visible:shadow-focus', size === 'sm' ? 'w-8' : size === 'lg' ? 'w-12' : 'w-10')}>
              <Minus className="size-4" />
            </button>
          )}
          <div className="relative flex flex-1 items-center">
            {(prefix ?? symbol) && <span className="pointer-events-none absolute left-3 text-sm text-text-3">{prefix ?? symbol}</span>}
            <input
              ref={ref}
              id={id}
              type="text"
              inputMode={decimals ? 'decimal' : 'numeric'}
              value={text}
              disabled={disabled}
              onFocus={() => {
                setFocused(true);
                setText(value === null ? '' : String(value));
              }}
              onBlur={() => {
                setFocused(false);
                commit(text);
              }}
              onChange={(e) => {
                setText(e.target.value);
                const n = parse(e.target.value, decimals);
                if (n !== null && (min === undefined || n >= min) && (max === undefined || n <= max)) onChange(n);
                else if (e.target.value === '') onChange(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  bump(1);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  bump(-1);
                }
              }}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              required={required}
              className={cn(controlBase, controlSize[size], 'tabular text-right', (prefix ?? symbol) && 'pl-8', suffix && 'pr-12', className)}
              {...rest}
            />
            {suffix && <span className="pointer-events-none absolute right-3 text-sm text-text-3">{suffix}</span>}
          </div>
          {stepper && (
            <button type="button" onClick={() => bump(1)} disabled={disabled || (max !== undefined && value !== null && value >= max)} aria-label="Increase" className={cn('inline-flex shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-text-2 hover:bg-surface-2 disabled:opacity-40 focus-visible:outline-none focus-visible:shadow-focus', size === 'sm' ? 'w-8' : size === 'lg' ? 'w-12' : 'w-10')}>
              <Plus className="size-4" />
            </button>
          )}
        </div>
      )}
    </Field>
  );
});
