import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface StatItem {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'up' | 'down' | 'brand' | 'accent';
}

export interface StatGridProps {
  items: StatItem[];
  columns?: 2 | 3 | 4 | 5 | 6;
  className?: string;
  /** compact inline list with dividers (detail panels) */
  variant?: 'grid' | 'inline';
  size?: 'sm' | 'md';
}

const colsClass = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4', 5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5', 6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' } as const;
const toneClass = { default: 'text-text', up: 'text-up', down: 'text-down', brand: 'text-brand', accent: 'text-accent' } as const;

/** Compact label/value grid for detail panels and summary strips. */
export function StatGrid({ items, columns = 4, className, variant = 'grid', size = 'md' }: StatGridProps) {
  if (variant === 'inline') {
    return (
      <dl className={cn('flex flex-wrap items-stretch divide-x divide-line rounded-lg border border-line bg-surface', className)}>
        {items.map((it, i) => (
          <div key={i} className={cn('flex min-w-[120px] flex-1 flex-col gap-0.5', size === 'sm' ? 'px-3 py-2' : 'px-4 py-3')}>
            <dt className="text-2xs font-medium uppercase tracking-wide text-text-3">{it.label}</dt>
            <dd className={cn('font-semibold tabular', size === 'sm' ? 'text-sm' : 'text-base', toneClass[it.tone ?? 'default'])}>{it.value}</dd>
            {it.hint && <dd className="text-2xs text-text-3">{it.hint}</dd>}
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className={cn('grid gap-3', colsClass[columns], className)}>
      {items.map((it, i) => (
        <div key={i} className={cn('rounded-md border border-line bg-surface-2/60', size === 'sm' ? 'p-2.5' : 'p-3')}>
          <dt className="text-2xs font-medium uppercase tracking-wide text-text-3">{it.label}</dt>
          <dd className={cn('mt-0.5 font-display font-semibold tabular', size === 'sm' ? 'text-base' : 'text-lg', toneClass[it.tone ?? 'default'])}>{it.value}</dd>
          {it.hint && <dd className="text-2xs text-text-3">{it.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
