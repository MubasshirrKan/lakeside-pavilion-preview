import { useState } from 'react';
import { resolveImage } from '@/portal/lib/images';
import { cn } from '@/lib/cn';

export interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  /** Status dot */
  status?: 'online' | 'away' | 'offline';
  square?: boolean;
}

const sizes = {
  xs: 'size-6 text-2xs',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-xl',
} as const;

const palette = [
  'bg-brand-soft text-brand',
  'bg-accent-soft text-accent',
  'bg-info-soft text-info',
  'bg-success-soft text-success',
  'bg-gold-soft text-accent',
  'bg-warn-soft text-warn',
];

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, src, size = 'md', className, status, square }: AvatarProps) {
  const [broken, setBroken] = useState(false);
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  const tone = palette[Math.abs(hash) % palette.length];
  const showImg = src && !broken;
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        role="img"
        aria-label={name}
        className={cn(
          'inline-flex items-center justify-center overflow-hidden font-semibold select-none',
          square ? 'rounded-md' : 'rounded-full',
          sizes[size],
          !showImg && tone,
        )}
      >
        {showImg ? <img src={src.startsWith('@assets/') ? resolveImage(src) : src} alt="" className="size-full object-cover" onError={() => setBroken(true)} /> : initialsOf(name)}
      </span>
      {status && (
        <span
          aria-hidden
          className={cn(
            'absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-surface',
            status === 'online' && 'bg-success',
            status === 'away' && 'bg-warn',
            status === 'offline' && 'bg-text-disabled',
          )}
        />
      )}
    </span>
  );
}

export function AvatarGroup({ people, max = 4, size = 'sm' }: { people: { name: string; src?: string }[]; max?: number; size?: AvatarProps['size'] }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="inline-flex items-center -space-x-2">
      {shown.map((p, i) => (
        <Avatar key={i} {...p} size={size} className="ring-2 ring-surface rounded-full" />
      ))}
      {rest > 0 && (
        <span className={cn('inline-flex items-center justify-center rounded-full bg-surface-3 text-text-2 font-medium ring-2 ring-surface', sizes[size ?? 'sm'])}>
          +{rest}
        </span>
      )}
    </span>
  );
}
