import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { formatPercent } from './money';
import { Skeleton } from './Skeleton';

export interface KpiTileProps {
  label: ReactNode;
  value: ReactNode;
  /** Percentage or absolute delta; colour from sign */
  delta?: number;
  /** Shown next to the delta (e.g. "vs last week") */
  deltaLabel?: ReactNode;
  /** Format delta as percent (default) or pass a custom string */
  deltaFormat?: 'percent' | 'raw' | ((d: number) => string);
  /** Sparkline or any small chart */
  sparkline?: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  loading?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'brand' | 'inverse';
  onClick?: () => void;
  /** Invert colours (e.g. for costs where down is good) */
  invertDelta?: boolean;
}

export function KpiTile({ label, value, delta, deltaLabel, deltaFormat = 'percent', sparkline, icon, hint, loading, className, size = 'md', tone = 'default', onClick, invertDelta }: KpiTileProps) {
  const { lang } = useT();
  const dir = delta === undefined || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
  const good = invertDelta ? dir === 'down' : dir === 'up';
  const deltaText =
    delta === undefined ? '' : typeof deltaFormat === 'function' ? deltaFormat(delta) : deltaFormat === 'percent' ? formatPercent(delta, { lang }) : String(delta);

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'relative flex flex-col gap-2 rounded-lg border text-left',
        tone === 'inverse' ? 'bg-surface-inverse text-text-inverse border-transparent' : tone === 'brand' ? 'bg-brand-soft border-transparent' : 'bg-surface border-line shadow-xs',
        size === 'sm' ? 'p-3' : size === 'lg' ? 'p-5' : 'p-4',
        onClick && 'transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:shadow-focus',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn('text-xs font-medium uppercase tracking-wide', tone === 'inverse' ? 'text-text-inverse/70' : 'text-text-3')}>{label}</span>
        {icon && <span className={cn('inline-flex shrink-0 [&>svg]:size-4', tone === 'inverse' ? 'text-gold' : 'text-brand')} aria-hidden>{icon}</span>}
      </div>
      {loading ? (
        <Skeleton className={cn('rounded-sm', size === 'lg' ? 'h-9 w-40' : 'h-7 w-32')} />
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <span className={cn('min-w-0 break-words font-display font-semibold tabular leading-none', size === 'sm' ? 'text-lg sm:text-xl' : size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl')}>{value}</span>
          {sparkline && <span className="ml-auto w-20 shrink-0">{sparkline}</span>}
        </div>
      )}
      {(delta !== undefined || hint) && !loading && (
        <div className="flex items-center gap-2 text-xs">
          {delta !== undefined && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-pill px-1.5 py-0.5 font-medium tabular',
                dir === 'flat' ? 'bg-surface-3 text-text-2' : good ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
                tone === 'inverse' && 'bg-white/10',
              )}
            >
              {dir === 'up' ? <ArrowUpRight className="size-3.5" /> : dir === 'down' ? <ArrowDownRight className="size-3.5" /> : <Minus className="size-3.5" />}
              {deltaText}
            </span>
          )}
          {(deltaLabel ?? hint) && <span className={cn(tone === 'inverse' ? 'text-text-inverse/60' : 'text-text-3')}>{deltaLabel ?? hint}</span>}
        </div>
      )}
    </Tag>
  );
}
