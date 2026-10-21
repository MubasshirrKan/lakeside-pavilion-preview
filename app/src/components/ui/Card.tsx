import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Elevation */
  elevated?: boolean;
  interactive?: boolean;
  tone?: 'default' | 'muted' | 'brand' | 'accent' | 'inverse';
  as?: 'div' | 'section' | 'article';
}

const pad = { none: '', sm: 'p-3', md: 'p-4 sm:p-5', lg: 'p-5 sm:p-6' } as const;
const tones = {
  default: 'bg-surface border-line',
  muted: 'bg-surface-2 border-line',
  brand: 'bg-brand-soft border-transparent',
  accent: 'bg-accent-soft border-transparent',
  inverse: 'bg-surface-inverse text-text-inverse border-transparent',
} as const;

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { padding = 'md', elevated = false, interactive = false, tone = 'default', as: Tag = 'div', className, children, ...rest },
  ref,
) {
  return (
    <Tag
      ref={ref}
      className={cn(
        'rounded-lg border',
        tones[tone],
        elevated ? 'shadow-md' : 'shadow-xs',
        interactive && 'transition-[box-shadow,border-color,transform] hover:shadow-md hover:border-line-strong cursor-pointer focus-visible:outline-none focus-visible:shadow-focus',
        pad[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
});

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, actions, icon, className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3 mb-4', className)}>
      <div className="flex items-start gap-2.5 min-w-0">
        {icon && <span className="mt-0.5 inline-flex shrink-0 text-brand [&>svg]:size-5" aria-hidden>{icon}</span>}
        <div className="min-w-0">
          <h3 className="font-display text-md font-semibold leading-snug text-text">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-text-3">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mt-4 pt-4 border-t border-line flex items-center justify-end gap-2', className)}>{children}</div>;
}
