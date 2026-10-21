import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface Breadcrumb {
  label: ReactNode;
  to?: string;
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Badge/status next to the title */
  meta?: ReactNode;
  /** Tabs or filters rendered under the header */
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function PageHeader({ title, subtitle, actions, breadcrumbs, meta, children, className, compact }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-3', compact ? 'mb-4' : 'mb-6', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="overflow-x-auto scroll-thin">
          <ol className="flex items-center gap-1 whitespace-nowrap text-xs text-text-3">
            {breadcrumbs.map((b, i) => {
              const last = i === breadcrumbs.length - 1;
              return (
                <li key={i} className="inline-flex items-center gap-1">
                  {b.to && !last ? (
                    <Link to={b.to} className="rounded-xs text-text-3 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:shadow-focus">
                      {b.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? 'page' : undefined} className={cn(last && 'text-text-2 font-medium')}>
                      {b.label}
                    </span>
                  )}
                  {!last && <ChevronRight className="size-3 text-text-disabled" aria-hidden />}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={cn('font-display font-semibold tracking-tight text-text', compact ? 'text-xl' : 'text-2xl sm:text-3xl')}>{title}</h1>
            {meta}
          </div>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-text-3 sm:text-base">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
