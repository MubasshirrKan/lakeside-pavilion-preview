import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface PillNavItem<V extends string = string> {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  count?: number | string;
  /** If set, renders as a router NavLink */
  to?: string;
  end?: boolean;
  disabled?: boolean;
}

export interface PillNavProps<V extends string = string> {
  items: PillNavItem<V>[];
  value?: V;
  onChange?: (value: V) => void;
  size?: 'sm' | 'md';
  className?: string;
  'aria-label'?: string;
}

/** Horizontal pill navigation (filters, sub-sections). Works as controlled buttons or router links. */
export function PillNav<V extends string = string>({ items, value, onChange, size = 'md', className, ...rest }: PillNavProps<V>) {
  const base = cn(
    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus',
    size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
  );
  const active = 'border-brand bg-brand text-on-brand';
  const idle = 'border-line bg-surface text-text-2 hover:border-line-strong hover:text-text';
  return (
    <nav aria-label={rest['aria-label']} className={cn('flex gap-2 overflow-x-auto scroll-thin pb-0.5', className)}>
      {items.map((it) => {
        const content = (
          <>
            {it.icon && <span className="inline-flex [&>svg]:size-4" aria-hidden>{it.icon}</span>}
            {it.label}
            {it.count !== undefined && <span className="rounded-pill bg-black/10 px-1.5 text-2xs tabular dark:bg-white/15">{it.count}</span>}
          </>
        );
        if (it.to) {
          return (
            <NavLink key={it.value} to={it.to} end={it.end} className={({ isActive }) => cn(base, isActive ? active : idle, it.disabled && 'pointer-events-none opacity-50')} aria-disabled={it.disabled}>
              {content}
            </NavLink>
          );
        }
        const isActive = value === it.value;
        return (
          <button key={it.value} type="button" onClick={() => onChange?.(it.value)} aria-pressed={isActive} disabled={it.disabled} className={cn(base, isActive ? active : idle, 'disabled:opacity-50')}>
            {content}
          </button>
        );
      })}
    </nav>
  );
}
