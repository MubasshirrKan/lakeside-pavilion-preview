// Pages with a sticky / fixed bottom action bar set `--fab-offset` on <html> so the
// AI chat launcher (src/ai/ChatWidget.tsx) sits above the bar instead of over it.

import { useEffect, useState } from 'react';

const PROP = '--fab-offset';
let holders = 0;

/**
 * Raise the AI launcher by `px` (or a CSS length) while the component is mounted.
 * `when` lets a page apply it only for the breakpoint where its bar is visible.
 */
export function useFabOffset(value: number | string, when: boolean = true): void {
  useEffect(() => {
    if (!when || typeof document === 'undefined') return;
    const root = document.documentElement;
    holders += 1;
    root.style.setProperty(PROP, typeof value === 'number' ? `${value}px` : value);
    return () => {
      holders -= 1;
      if (holders <= 0) {
        holders = 0;
        root.style.removeProperty(PROP);
      }
    };
  }, [value, when]);
}

/** True when the viewport is at most `px` wide (tracks resizes). */
export function useMaxWidth(px: number): boolean {
  const query = `(max-width: ${px}px)`;
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}
