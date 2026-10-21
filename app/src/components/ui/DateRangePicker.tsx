import { useId, type ReactNode } from 'react';
import dayjs from 'dayjs';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { controlBase, controlSize, type ControlSize } from './Field';

export interface DateRange {
  from: string | null; // YYYY-MM-DD
  to: string | null;
}

export interface DateRangePreset {
  label: ReactNode;
  range: () => DateRange;
}

export interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  label?: ReactNode;
  presets?: DateRangePreset[];
  size?: ControlSize;
  className?: string;
  min?: string;
  max?: string;
  error?: ReactNode;
}

export const defaultPresets = (): DateRangePreset[] => {
  const today = dayjs();
  const f = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD');
  return [
    { label: '7D', range: () => ({ from: f(today.subtract(6, 'day')), to: f(today) }) },
    { label: '30D', range: () => ({ from: f(today.subtract(29, 'day')), to: f(today) }) },
    { label: '90D', range: () => ({ from: f(today.subtract(89, 'day')), to: f(today) }) },
    { label: 'YTD', range: () => ({ from: f(today.startOf('year')), to: f(today) }) },
    { label: '1Y', range: () => ({ from: f(today.subtract(1, 'year')), to: f(today) }) },
  ];
};

/** Simple two-field date range with optional presets. Uses native date inputs (mobile friendly). */
export function DateRangePicker({ value, onChange, label, presets, size = 'md', className, min, max, error }: DateRangePickerProps) {
  const { t } = useT();
  const id = useId();
  const invalid = !!error || (value.from && value.to && value.from > value.to);
  const activePreset = presets?.findIndex((p) => {
    const r = p.range();
    return r.from === value.from && r.to === value.to;
  });

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <span id={`${id}-label`} className="text-sm font-medium text-text">
          {label}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby={label ? `${id}-label` : undefined}>
        <div className="relative flex items-center">
          <Calendar className="pointer-events-none absolute left-3 size-4 text-text-3" aria-hidden />
          <input type="date" aria-label={t('common.from')} value={value.from ?? ''} min={min} max={value.to ?? max} onChange={(e) => onChange({ ...value, from: e.target.value || null })} aria-invalid={invalid || undefined} className={cn(controlBase, controlSize[size], 'w-auto pl-9 tabular')} />
        </div>
        <span className="text-text-3" aria-hidden>
          →
        </span>
        <input type="date" aria-label={t('common.to')} value={value.to ?? ''} min={value.from ?? min} max={max} onChange={(e) => onChange({ ...value, to: e.target.value || null })} aria-invalid={invalid || undefined} className={cn(controlBase, controlSize[size], 'w-auto tabular')} />
        {presets && presets.length > 0 && (
          <div className="flex items-center gap-1 rounded-md border border-line bg-surface-2 p-0.5">
            {presets.map((p, i) => (
              <button key={i} type="button" onClick={() => onChange(p.range())} aria-pressed={activePreset === i} className={cn('rounded-sm px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus', activePreset === i ? 'bg-surface text-text shadow-xs' : 'text-text-2 hover:text-text')}>
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
