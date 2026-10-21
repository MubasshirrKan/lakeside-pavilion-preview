import { cn } from '@/lib/cn';

export interface SkeletonProps {
  className?: string;
  /** Preset shapes */
  variant?: 'text' | 'rect' | 'circle';
  width?: number | string;
  height?: number | string;
  lines?: number;
}

export function Skeleton({ className, variant = 'rect', width, height, lines }: SkeletonProps) {
  if (variant === 'text' && lines && lines > 1) {
    return (
      <div className={cn('flex flex-col gap-2', className)} aria-hidden>
        {Array.from({ length: lines }).map((_, i) => (
          <span key={i} className="lp-skeleton block h-3.5 rounded-xs" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
        ))}
      </div>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        'lp-skeleton block',
        variant === 'circle' ? 'rounded-full' : variant === 'text' ? 'h-3.5 rounded-xs' : 'rounded-md',
        className,
      )}
      style={{ width, height }}
    />
  );
}

/** Table-shaped skeleton for lists. */
export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-live="polite">
      <div className="flex gap-3">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-3 flex-1 rounded-xs" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-4 flex-1 rounded-xs" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-lg border border-line bg-surface p-4 flex flex-col gap-3" aria-busy>
      <Skeleton className="h-3 w-24 rounded-xs" />
      <Skeleton className="h-7 w-40 rounded-sm" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
