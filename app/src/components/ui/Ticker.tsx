import { useEffect, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';

export interface TickerItem {
  id: string;
  content: ReactNode;
  tone?: 'default' | 'up' | 'down' | 'accent' | 'info';
  onClick?: () => void;
}

export interface TickerProps {
  items: TickerItem[];
  /** seconds for one full loop */
  speed?: number;
  className?: string;
  /** Show pause button (default true) */
  pausable?: boolean;
  /** Label slot at the left (e.g. "LIVE") */
  leading?: ReactNode;
  height?: number;
}

/** Horizontal marquee. Pauses on hover/focus, honours prefers-reduced-motion (renders a scrollable row). */
export function Ticker({ items, speed = 45, className, pausable = true, leading, height = 36 }: TickerProps) {
  const { t } = useT();
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const isPaused = paused || hover;
  const toneClass = { default: 'text-text', up: 'text-up', down: 'text-down', accent: 'text-accent', info: 'text-info' } as const;

  const renderItems = (ariaHidden?: boolean) =>
    items.map((it) => {
      const inner = <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs tabular', toneClass[it.tone ?? 'default'])}>{it.content}</span>;
      return (
        <li key={it.id} className="inline-flex items-center px-4 border-r border-line/70 last:border-r-0" aria-hidden={ariaHidden}>
          {it.onClick ? (
            <button type="button" onClick={it.onClick} tabIndex={ariaHidden ? -1 : 0} className="rounded-xs hover:underline underline-offset-2 focus-visible:outline-none focus-visible:shadow-focus">
              {inner}
            </button>
          ) : (
            inner
          )}
        </li>
      );
    });

  return (
    <div className={cn('relative flex items-stretch overflow-hidden border-b border-line bg-surface', className)} style={{ height }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
      {leading && <div className="z-10 flex shrink-0 items-center gap-1.5 border-r border-line bg-surface px-3 text-2xs font-semibold uppercase tracking-wider text-brand">{leading}</div>}
      <div className="relative flex-1 overflow-hidden" role="marquee" aria-live="off">
        {reduced || items.length === 0 ? (
          <ul className="flex h-full items-center overflow-x-auto scroll-thin">{renderItems()}</ul>
        ) : (
          <div className="flex h-full w-max items-center lp-marquee" data-paused={isPaused} style={{ ['--marquee-duration' as string]: `${speed}s` }}>
            <ul className="flex h-full items-center">{renderItems()}</ul>
            <ul className="flex h-full items-center">{renderItems(true)}</ul>
          </div>
        )}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-surface to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-surface to-transparent" aria-hidden />
      </div>
      {pausable && !reduced && (
        <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? t('common.play') : t('common.pause')} className="z-10 inline-flex w-9 shrink-0 items-center justify-center border-l border-line bg-surface text-text-3 hover:text-text focus-visible:outline-none focus-visible:shadow-focus">
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
      )}
    </div>
  );
}
