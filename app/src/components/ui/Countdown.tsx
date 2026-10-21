import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { toBanglaDigits } from '@/i18n/digits';

export interface CountdownProps {
  /** Target date (ISO string, Date or ms) */
  to: string | number | Date;
  /** Units shown; 'auto' shows days+hours when > 1 day, otherwise h:m:s */
  units?: 'auto' | 'days' | 'days-hours' | 'full';
  variant?: 'inline' | 'tiles';
  className?: string;
  onComplete?: () => void;
  endedLabel?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return { days, hours, minutes, seconds, total };
}

export function Countdown({ to, units = 'auto', variant = 'inline', className, onComplete, endedLabel, size = 'md' }: CountdownProps) {
  const { t, lang } = useT();
  const target = typeof to === 'number' ? to : new Date(to).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const remaining = target - Date.now();
    if (remaining <= 0) return;
    const needsSeconds = units === 'full' || (units === 'auto' && remaining < 86400_000);
    const id = window.setInterval(() => setNow(Date.now()), needsSeconds ? 1000 : 60_000);
    return () => window.clearInterval(id);
  }, [target, units]);

  useEffect(() => {
    if (target - now <= 0) onComplete?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, now <= target]);

  const d = splitDuration(target - now);
  const ended = d.total <= 0;
  const n = (v: number, padTo = 2) => {
    const s = String(v).padStart(padTo, '0');
    return lang === 'bn' ? toBanglaDigits(s) : s;
  };

  if (ended) return <span className={cn('text-text-3', className)}>{endedLabel ?? t('common.ended')}</span>;

  let parts: { v: string; u: string }[];
  const mode = units === 'auto' ? (d.days >= 1 ? 'days-hours' : 'full') : units;
  if (mode === 'days') parts = [{ v: n(d.days, 1), u: t('common.days') }];
  else if (mode === 'days-hours') parts = [{ v: n(d.days, 1), u: t('common.days') }, { v: n(d.hours), u: t('common.hours') }];
  else parts = [...(d.days ? [{ v: n(d.days, 1), u: t('common.days') }] : []), { v: n(d.hours), u: t('common.hours') }, { v: n(d.minutes), u: t('common.minutes') }, { v: n(d.seconds), u: t('common.seconds') }];

  if (variant === 'tiles') {
    return (
      <div className={cn('inline-flex items-stretch gap-1.5', className)} role="timer" aria-live="off">
        {parts.map((p, i) => (
          <div key={i} className={cn('flex min-w-[3rem] flex-col items-center rounded-md border border-line bg-surface', size === 'sm' ? 'px-2 py-1' : 'px-2.5 py-1.5')}>
            <span className={cn('font-display font-semibold tabular leading-none', size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-xl')}>{p.v}</span>
            <span className="mt-1 text-2xs uppercase tracking-wide text-text-3">{p.u}</span>
          </div>
        ))}
      </div>
    );
  }
  const short: Record<string, string> = { [t('common.days')]: t('common.day'), [t('common.hours')]: t('common.hour'), [t('common.minutes')]: t('common.minute'), [t('common.seconds')]: t('common.second') };
  return (
    <span className={cn('inline-flex items-baseline gap-1 tabular', size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base', className)} role="timer" aria-live="off">
      {parts.map((p, i) => (
        <span key={i}>
          <span className="font-semibold text-text">{p.v}</span>
          <span className="ml-0.5 text-xs text-text-3">{short[p.u]}</span>
        </span>
      ))}
    </span>
  );
}
