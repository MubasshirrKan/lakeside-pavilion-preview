// Lightweight number/money formatting used inside UI primitives.
// Feature code should prefer src/data/format.ts (data agent) which is the canonical formatter.

import type { Currency, Lang } from '@/data/types';
import { toBanglaDigits } from '@/i18n/digits';

const bdtFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }); // lakh/crore grouping
const bdtFmtDec = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const usdFmtDec = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const CURRENCY_SYMBOL: Record<Currency, string> = { BDT: '৳', USD: '$' };

/** Format a number with BDT (lakh/crore) or USD grouping. */
export function formatNumber(value: number, opts: { currency?: Currency; decimals?: boolean; lang?: Lang } = {}): string {
  const { currency = 'BDT', decimals = false, lang = 'en' } = opts;
  const f = currency === 'BDT' ? (decimals ? bdtFmtDec : bdtFmt) : decimals ? usdFmtDec : usdFmt;
  const s = f.format(value);
  return lang === 'bn' ? toBanglaDigits(s) : s;
}

/** ৳12,34,567 / $12,345 — sign-aware. */
export function formatMoney(value: number, opts: { currency?: Currency; decimals?: boolean; lang?: Lang; signed?: boolean } = {}): string {
  const { currency = 'BDT', signed = false } = opts;
  const abs = formatNumber(Math.abs(value), opts);
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return `${sign}${CURRENCY_SYMBOL[currency]}${abs}`;
}

/** Compact: ৳1.2 Cr, ৳45 L, $1.2M */
export function formatCompact(value: number, opts: { currency?: Currency; lang?: Lang } = {}): string {
  const { currency = 'BDT', lang = 'en' } = opts;
  const abs = Math.abs(value);
  let s: string;
  if (currency === 'BDT') {
    if (abs >= 1e7) s = `${(abs / 1e7).toFixed(abs >= 1e8 ? 0 : 2).replace(/\.00$/, '')} Cr`;
    else if (abs >= 1e5) s = `${(abs / 1e5).toFixed(abs >= 1e6 ? 0 : 1).replace(/\.0$/, '')} L`;
    else s = bdtFmt.format(abs);
  } else {
    if (abs >= 1e9) s = `${(abs / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
    else if (abs >= 1e6) s = `${(abs / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
    else if (abs >= 1e3) s = `${(abs / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
    else s = usdFmt.format(abs);
  }
  const out = `${value < 0 ? '−' : ''}${CURRENCY_SYMBOL[currency]}${s}`;
  return lang === 'bn' ? toBanglaDigits(out.replace(' Cr', ' কোটি').replace(' L', ' লাখ')) : out;
}

export function formatPercent(value: number, opts: { lang?: Lang; signed?: boolean; decimals?: number } = {}): string {
  const { lang = 'en', signed = true, decimals = 1 } = opts;
  const s = `${signed && value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(decimals)}%`;
  return lang === 'bn' ? toBanglaDigits(s) : s;
}
