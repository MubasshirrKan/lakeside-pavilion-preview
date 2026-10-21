import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { toBanglaDigits } from '@/i18n/digits';

export interface ProgressRingProps {
  /** 0–100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'brand' | 'accent' | 'success' | 'warn' | 'danger' | 'gold';
  label?: ReactNode;
  /** Show percentage in centre (default true when no children) */
  showValue?: boolean;
  children?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

const toneColor = { brand: 'var(--brand)', accent: 'var(--accent)', success: 'var(--success)', warn: 'var(--warn)', danger: 'var(--danger)', gold: 'var(--gold)' } as const;

export function ProgressRing({ value, size = 64, strokeWidth = 6, tone = 'brand', label, showValue, children, className, ...rest }: ProgressRingProps) {
  const { lang } = useT();
  const v = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dash = (v / 100) * c;
  const pct = `${Math.round(v)}%`;
  return (
    <div className={cn('inline-flex flex-col items-center gap-1.5', className)}>
      <div className="relative inline-flex" style={{ width: size, height: size }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-label={rest['aria-label'] ?? (typeof label === 'string' ? label : 'Progress')}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={strokeWidth} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={toneColor[tone]} strokeWidth={strokeWidth} strokeLinecap="round" strokeDasharray={`${dash} ${c - dash}`} className="transition-[stroke-dasharray] duration-500 ease-out" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-center">
          {children ?? ((showValue ?? true) && <span className="font-display font-semibold tabular" style={{ fontSize: Math.max(10, size * 0.22) }}>{lang === 'bn' ? toBanglaDigits(pct) : pct}</span>)}
        </div>
      </div>
      {label && <span className="text-xs text-text-3">{label}</span>}
    </div>
  );
}

/** Linear bar companion. */
export function ProgressBar({ value, tone = 'brand', className, size = 'md', label, showValue }: { value: number; tone?: ProgressRingProps['tone']; className?: string; size?: 'sm' | 'md'; label?: ReactNode; showValue?: boolean }) {
  const { lang } = useT();
  const v = Math.max(0, Math.min(100, value));
  const pct = `${Math.round(v)}%`;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-2">{label}</span>
          {showValue && <span className="tabular font-medium text-text">{lang === 'bn' ? toBanglaDigits(pct) : pct}</span>}
        </div>
      )}
      <div className={cn('w-full overflow-hidden rounded-pill bg-surface-3', size === 'sm' ? 'h-1.5' : 'h-2')} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
        <div className="h-full rounded-pill transition-[width] duration-500 ease-out" style={{ width: pct, background: toneColor[tone ?? 'brand'] }} />
      </div>
    </div>
  );
}
