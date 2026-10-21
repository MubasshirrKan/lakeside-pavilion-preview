import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem<V extends string = string> {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  count?: number | string;
  disabled?: boolean;
}

export interface TabsProps<V extends string = string> {
  items: TabItem<V>[];
  value: V;
  onChange: (value: V) => void;
  /** underline (default), pills, or segmented control */
  variant?: 'underline' | 'pills' | 'segmented';
  size?: 'sm' | 'md';
  className?: string;
  /** Make the tablist scroll horizontally on small screens (default true) */
  scrollable?: boolean;
  'aria-label'?: string;
  /** Optional panel content keyed by tab value; if provided, renders the active panel */
  panels?: Partial<Record<V, ReactNode>>;
  fullWidth?: boolean;
}

export function Tabs<V extends string = string>({
  items,
  value,
  onChange,
  variant = 'underline',
  size = 'md',
  className,
  scrollable = true,
  panels,
  fullWidth,
  ...rest
}: TabsProps<V>) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((i) => !i.disabled);
    const idx = enabled.findIndex((i) => i.value === value);
    if (idx < 0) return;
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % enabled.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = enabled.length - 1;
    else return;
    e.preventDefault();
    const target = enabled[next];
    onChange(target.value);
    const btn = listRef.current?.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(target.value)}"]`);
    btn?.focus();
  };

  const base = 'inline-flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus disabled:opacity-40 disabled:pointer-events-none';
  const sz = size === 'sm' ? 'text-xs h-8 px-2.5' : 'text-sm h-10 px-3.5';

  return (
    <div className={className}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={rest['aria-label']}
        onKeyDown={onKeyDown}
        className={cn(
          'flex',
          scrollable && 'overflow-x-auto scroll-thin',
          variant === 'underline' && 'border-b border-line gap-1',
          variant === 'pills' && 'gap-1.5',
          variant === 'segmented' && 'rounded-md bg-surface-2 p-1 gap-0.5 border border-line',
          fullWidth && '[&>button]:flex-1 [&>button]:justify-center',
        )}
      >
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              id={`${id}-tab-${item.value}`}
              aria-selected={active}
              aria-controls={panels ? `${id}-panel-${item.value}` : undefined}
              tabIndex={active ? 0 : -1}
              disabled={item.disabled}
              data-value={item.value}
              onClick={() => onChange(item.value)}
              className={cn(
                base,
                sz,
                variant === 'underline' &&
                  cn(
                    '-mb-px border-b-2 rounded-t-xs',
                    active ? 'border-brand text-text' : 'border-transparent text-text-2 hover:text-text hover:border-line-strong',
                  ),
                variant === 'pills' &&
                  cn('rounded-pill', active ? 'bg-brand text-on-brand' : 'text-text-2 hover:bg-surface-2 hover:text-text'),
                variant === 'segmented' &&
                  cn(
                    'rounded-sm',
                    size === 'sm' ? 'h-7' : 'h-8',
                    active ? 'bg-surface text-text shadow-xs' : 'text-text-2 hover:text-text',
                  ),
              )}
            >
              {item.icon && <span className="inline-flex [&>svg]:size-4" aria-hidden>{item.icon}</span>}
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cn(
                    'ml-0.5 inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-2xs tabular',
                    active && variant === 'pills' ? 'bg-white/20 text-on-brand' : 'bg-surface-3 text-text-2',
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {panels && (
        <div role="tabpanel" id={`${id}-panel-${value}`} aria-labelledby={`${id}-tab-${value}`} className="pt-4 focus:outline-none" tabIndex={0}>
          {panels[value]}
        </div>
      )}
    </div>
  );
}
