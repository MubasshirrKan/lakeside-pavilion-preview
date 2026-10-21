import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { toBanglaDigits } from '@/i18n/digits';
import type { NavGroup } from './nav';

export interface SideNavProps {
  groups: NavGroup[];
  collapsed?: boolean;
  dense?: boolean;
  counts?: Record<string, number>;
  onNavigate?: () => void;
  className?: string;
}

/** Vertical navigation list used by both shells. */
export function SideNav({ groups, collapsed = false, dense = false, counts, onNavigate, className }: SideNavProps) {
  const { t, lang } = useT();
  const fmt = (n: number) => (lang === 'bn' ? toBanglaDigits(String(n)) : String(n));
  return (
    <nav aria-label={t('nav.menu')} className={cn('flex flex-col gap-4', className)}>
      {groups.map((g, gi) => (
        <div key={gi} className="flex flex-col gap-0.5">
          {!collapsed && groups.length > 1 && (
            <p className={cn('px-3 text-2xs font-semibold uppercase tracking-[0.12em] text-text-3', dense ? 'mb-0.5' : 'mb-1')}>{t(g.labelKey)}</p>
          )}
          {collapsed && gi > 0 && <span className="mx-auto my-1 h-px w-6 bg-line" aria-hidden />}
          {g.items.map((item) => {
            const Icon = item.icon;
            const count = item.countKey ? counts?.[item.countKey] : undefined;
            const label = t(item.labelKey);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-md font-medium transition-colors hover:no-underline focus-visible:outline-none focus-visible:shadow-focus',
                    dense ? 'h-8 px-2.5 text-[13px]' : 'h-10 px-3 text-sm',
                    collapsed && 'justify-center px-0',
                    isActive ? 'bg-nav-active text-brand' : 'text-text-2 hover:bg-surface-2 hover:text-text',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && !collapsed && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-brand" />}
                    <Icon className={cn('shrink-0', dense ? 'size-4' : 'size-[18px]', isActive ? 'text-brand' : 'text-text-3 group-hover:text-text-2')} aria-hidden />
                    {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                    {count !== undefined && count > 0 && (
                      <span className={cn('inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-2xs font-semibold tabular', isActive ? 'bg-brand text-on-brand' : 'bg-surface-3 text-text-2', collapsed && 'absolute -right-0.5 -top-0.5 min-w-4 px-1 h-4')}>
                        {fmt(count > 99 ? 99 : count)}
                        {count > 99 && '+'}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
