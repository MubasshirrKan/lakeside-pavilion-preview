import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SectionHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  as?: 'h2' | 'h3' | 'h4';
}

export function SectionHeader({ title, subtitle, actions, eyebrow, size = 'md', className, as: Tag = 'h2' }: SectionHeaderProps) {
  const titleSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg';
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-2xs font-semibold uppercase tracking-[0.12em] text-accent">{eyebrow}</p>}
        <Tag className={cn('font-display font-semibold leading-tight text-text', titleSize)}>{title}</Tag>
        {subtitle && <p className="mt-1 text-sm text-text-3 max-w-prose">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
