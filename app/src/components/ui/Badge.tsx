import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'brand' | 'accent' | 'success' | 'warn' | 'danger' | 'info' | 'gold';
export type BadgeVariant = 'soft' | 'solid' | 'outline';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
  icon?: ReactNode;
  pulse?: boolean;
}

const soft: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-text-2',
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  gold: 'bg-gold-soft text-accent',
};
const solid: Record<BadgeTone, string> = {
  neutral: 'bg-surface-inverse text-text-inverse',
  brand: 'bg-brand text-on-brand',
  accent: 'bg-accent text-white',
  success: 'bg-success text-white',
  warn: 'bg-warn text-white',
  danger: 'bg-danger text-white',
  info: 'bg-info text-white',
  gold: 'bg-gold text-ink',
};
const outline: Record<BadgeTone, string> = {
  neutral: 'border border-line-strong text-text-2',
  brand: 'border border-brand text-brand',
  accent: 'border border-accent text-accent',
  success: 'border border-success text-success',
  warn: 'border border-warn text-warn',
  danger: 'border border-danger text-danger',
  info: 'border border-info text-info',
  gold: 'border border-gold text-accent',
};
const dotColor: Record<BadgeTone, string> = {
  neutral: 'bg-text-3',
  brand: 'bg-brand',
  accent: 'bg-accent',
  success: 'bg-success',
  warn: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-info',
  gold: 'bg-gold',
};

export function Badge({ tone = 'neutral', variant = 'soft', size = 'md', dot, icon, pulse, className, children, ...rest }: BadgeProps) {
  const palette = variant === 'solid' ? solid : variant === 'outline' ? outline : soft;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill font-medium whitespace-nowrap',
        size === 'sm' ? 'h-5 px-2 text-2xs' : 'h-6 px-2.5 text-xs',
        palette[tone],
        className,
      )}
      {...rest}
    >
      {dot && (
        <span className="relative inline-flex size-1.5">
          {pulse && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', dotColor[tone])} />}
          <span className={cn('relative inline-flex size-1.5 rounded-full', variant === 'solid' ? 'bg-current' : dotColor[tone])} />
        </span>
      )}
      {icon && <span className="inline-flex [&>svg]:size-3" aria-hidden>{icon}</span>}
      {children}
    </span>
  );
}

/** Map any domain status string to a badge tone. Feature agents can extend via `overrides`. */
export function statusTone(status: string, overrides?: Record<string, BadgeTone>): BadgeTone {
  if (overrides && status in overrides) return overrides[status];
  switch (status) {
    case 'approved':
    case 'verified':
    case 'confirmed':
    case 'done':
    case 'active':
    case 'paid':
    case 'operational':
    case 'accepted':
    case 'registered':
    case 'handed_over':
    case 'qualified':
    case 'sent':
    case 'invested':
    case 'matured':
      return 'success';
    case 'submitted':
    case 'under_review':
    case 'verifying':
    case 'pending_payment':
    case 'awaiting_verification':
    case 'in_progress':
    case 'awaiting_buyer':
    case 'awaiting_admin':
    case 'pending':
    case 'requested':
    case 'batched':
    case 'queued':
    case 'nominations':
    case 'voting':
    case 'under_construction':
    case 'contacted':
    case 'scheduled':
    case 'pending_sale':
      return 'warn';
    case 'rejected':
    case 'failed':
    case 'blocked':
    case 'suspended':
    case 'clawed_back':
    case 'flagged':
    case 'lost':
    case 'frozen':
      return 'danger';
    case 'needs_changes':
    case 'refunded':
    case 'new':
    case 'booked':
    case 'planning':
      return 'info';
    case 'sold_out':
    case 'sold':
      return 'accent';
    case 'open':
    case 'cart':
    case 'draft':
      return 'brand';
    default:
      return 'neutral';
  }
}
