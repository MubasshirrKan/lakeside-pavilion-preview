// Formatting: money (৳ / USD, lakh-crore short forms), numbers, dates, relative
// time, Bangla digits. All money in state is integer BDT; conversion happens here.

import dayjs from 'dayjs';
import type { Currency, ISODate, Lang, Money } from './types.ts';

// ---------- Bangla digits ----------

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Convert every ASCII digit in a string to Bangla digits. Safe for already-converted strings. */
export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function localiseDigits(input: string | number, lang: Lang): string {
  return lang === 'bn' ? toBanglaDigits(input) : String(input);
}

// ---------- configurable rate ----------

let usdRate = 122;
/** Set the BDT per USD rate (the store syncs this from settings). */
export function setUsdRate(rate: number): void {
  if (Number.isFinite(rate) && rate > 0) usdRate = rate;
}
export function getUsdRate(): number {
  return usdRate;
}
export function toUsd(bdt: Money, rate = usdRate): number {
  return bdt / rate;
}
export function fromUsd(usd: number, rate = usdRate): Money {
  return Math.round(usd * rate);
}

// ---------- numbers ----------

function groupIndian(intPart: string): string {
  // 12,34,56,789 style grouping used in Bangladesh
  if (intPart.length <= 3) return intPart;
  const last3 = intPart.slice(-3);
  let rest = intPart.slice(0, -3);
  const groups: string[] = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) groups.unshift(rest);
  return `${groups.join(',')},${last3}`;
}

export interface NumberOptions {
  decimals?: number;
  /** Use 12,34,567 grouping (default for BDT) or 1,234,567 (default for USD). */
  grouping?: 'indian' | 'western';
  lang?: Lang;
}

export function formatNumber(value: number, opts: NumberOptions = {}): string {
  const { decimals = 0, grouping = 'indian', lang = 'en' } = opts;
  if (!Number.isFinite(value)) return '—';
  const neg = value < 0;
  const fixed = Math.abs(value).toFixed(decimals);
  const [intPart, frac] = fixed.split('.');
  const grouped = grouping === 'indian' ? groupIndian(intPart) : intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const out = `${neg ? '-' : ''}${grouped}${frac ? `.${frac}` : ''}`;
  return localiseDigits(out, lang);
}

export function pct(value: number, lang: Lang = 'en', decimals = 1, signed = false): string {
  const s = `${signed && value > 0 ? '+' : ''}${value.toFixed(decimals)}%`;
  return localiseDigits(s, lang);
}

// ---------- money ----------

export interface MoneyOptions {
  /** Short form: ৳12.5 lakh / ৳1.2 crore (BDT) or $1.2M (USD). */
  short?: boolean;
  /** Override the USD rate for this call. */
  usdRate?: number;
  decimals?: number;
  /** Prefix + for positive amounts. */
  signed?: boolean;
  /** Omit the currency symbol. */
  bare?: boolean;
}

const LAKH = 100_000;
const CRORE = 10_000_000;

function shortBdt(abs: number, lang: Lang): string {
  if (abs >= CRORE) {
    const v = abs / CRORE;
    const n = v >= 100 ? v.toFixed(0) : v.toFixed(v >= 10 ? 1 : 2);
    return `${localiseDigits(n, lang)} ${lang === 'bn' ? 'কোটি' : 'crore'}`;
  }
  if (abs >= LAKH) {
    const v = abs / LAKH;
    const n = v >= 100 ? v.toFixed(0) : v.toFixed(v >= 10 ? 1 : 2);
    return `${localiseDigits(n, lang)} ${lang === 'bn' ? 'লাখ' : 'lakh'}`;
  }
  if (abs >= 1000) {
    const v = abs / 1000;
    return `${localiseDigits(v >= 100 ? v.toFixed(0) : v.toFixed(1), lang)}k`;
  }
  return formatNumber(abs, { lang });
}

function shortUsd(abs: number, lang: Lang): string {
  if (abs >= 1_000_000_000) return `${localiseDigits((abs / 1_000_000_000).toFixed(2), lang)}B`;
  if (abs >= 1_000_000) return `${localiseDigits((abs / 1_000_000).toFixed(2), lang)}M`;
  if (abs >= 1000) return `${localiseDigits((abs / 1000).toFixed(1), lang)}k`;
  return formatNumber(abs, { lang, grouping: 'western', decimals: 2 });
}

/**
 * Format a BDT amount in the requested currency and language.
 * money(1250000) -> "৳12,50,000"; money(1250000, 'BDT', 'en', { short: true }) -> "৳12.5 lakh";
 * money(1250000, 'USD') -> "$10,245.90"; lang 'bn' uses Bangla digits.
 */
export function money(amount: Money, currency: Currency = 'BDT', lang: Lang = 'en', opts: MoneyOptions = {}): string {
  if (!Number.isFinite(amount)) return '—';
  const rate = opts.usdRate ?? usdRate;
  const value = currency === 'USD' ? amount / rate : amount;
  const neg = value < 0;
  const abs = Math.abs(value);
  const symbol = opts.bare ? '' : currency === 'USD' ? '$' : '৳';
  let body: string;
  if (opts.short) {
    body = currency === 'USD' ? shortUsd(abs, lang) : shortBdt(abs, lang);
  } else {
    const decimals = opts.decimals ?? (currency === 'USD' ? 2 : 0);
    body = formatNumber(abs, { decimals, grouping: currency === 'USD' ? 'western' : 'indian', lang });
  }
  const sign = neg ? '-' : opts.signed && value > 0 ? '+' : '';
  return `${sign}${symbol}${body}`;
}

/** Both currencies for NRB/international users: "৳12,50,000 (≈ $10,246)". */
export function moneyDual(amount: Money, lang: Lang = 'en', opts: MoneyOptions = {}): string {
  return `${money(amount, 'BDT', lang, opts)} (≈ ${money(amount, 'USD', lang, { ...opts, decimals: 0 })})`;
}

// ---------- dates ----------

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];
const BN_MONTHS_SHORT = ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে'];

export type DateStyle = 'short' | 'medium' | 'long' | 'numeric' | 'month';

/** date('2026-10-19T08:00:00Z') -> "19 Oct 2026"; 'bn' -> "১৯ অক্টো ২০২৬". */
export function date(iso: ISODate | Date | undefined | null, lang: Lang = 'en', style: DateStyle = 'medium'): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  if (!d.isValid()) return '—';
  if (lang === 'bn') {
    const m = d.month();
    const day = toBanglaDigits(d.date());
    const year = toBanglaDigits(d.year());
    switch (style) {
      case 'numeric':
        return toBanglaDigits(d.format('DD/MM/YYYY'));
      case 'short':
        return `${day} ${BN_MONTHS_SHORT[m]}`;
      case 'long':
        return `${day} ${BN_MONTHS[m]} ${year}`;
      case 'month':
        return `${BN_MONTHS[m]} ${year}`;
      default:
        return `${day} ${BN_MONTHS_SHORT[m]} ${year}`;
    }
  }
  switch (style) {
    case 'numeric':
      return d.format('DD/MM/YYYY');
    case 'short':
      return d.format('D MMM');
    case 'long':
      return d.format('D MMMM YYYY');
    case 'month':
      return d.format('MMMM YYYY');
    default:
      return d.format('D MMM YYYY');
  }
}

export function time(iso: ISODate | Date | undefined | null, lang: Lang = 'en'): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  if (!d.isValid()) return '—';
  const s = d.format('h:mm A');
  return lang === 'bn' ? toBanglaDigits(s).replace('AM', 'পূর্বাহ্ণ').replace('PM', 'অপরাহ্ণ') : s;
}

export function dateTime(iso: ISODate | Date | undefined | null, lang: Lang = 'en'): string {
  if (!iso) return '—';
  return `${date(iso, lang)}, ${time(iso, lang)}`;
}

/** Relative time: "3 minutes ago", "in 12 days"; 'bn' variants. */
export function relativeTime(iso: ISODate | Date, lang: Lang = 'en', now: ISODate | Date = new Date()): string {
  const diffMs = new Date(iso).getTime() - new Date(now).getTime();
  const past = diffMs < 0;
  const abs = Math.abs(diffMs);
  const sec = Math.round(abs / 1000);
  const min = Math.round(sec / 60);
  const hr = Math.round(min / 60);
  const day = Math.round(hr / 24);
  const month = Math.round(day / 30);
  const year = Math.round(day / 365);
  let n: number;
  let unitEn: string;
  let unitBn: string;
  if (sec < 45) {
    return lang === 'bn' ? 'এইমাত্র' : 'just now';
  } else if (min < 60) {
    n = min; unitEn = 'minute'; unitBn = 'মিনিট';
  } else if (hr < 24) {
    n = hr; unitEn = 'hour'; unitBn = 'ঘণ্টা';
  } else if (day < 30) {
    n = day; unitEn = 'day'; unitBn = 'দিন';
  } else if (month < 12) {
    n = month; unitEn = 'month'; unitBn = 'মাস';
  } else {
    n = year; unitEn = 'year'; unitBn = 'বছর';
  }
  if (lang === 'bn') {
    return past ? `${toBanglaDigits(n)} ${unitBn} আগে` : `${toBanglaDigits(n)} ${unitBn} পরে`;
  }
  const unit = n === 1 ? unitEn : `${unitEn}s`;
  return past ? `${n} ${unit} ago` : `in ${n} ${unit}`;
}

/** Days remaining label used by maturity countdowns. */
export function daysLabel(days: number, lang: Lang = 'en'): string {
  if (lang === 'bn') return `${toBanglaDigits(days)} দিন`;
  return `${days} day${days === 1 ? '' : 's'}`;
}

// ---------- people / misc ----------

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

/** "Rahim Uddin" -> "R. Uddin" (used by the public trade feed). */
export function anonymiseName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return `${parts[0][0]}.`;
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

/** +8801712345678 -> +88017****5678 */
export function maskPhone(phone: string): string {
  if (phone.length < 8) return phone;
  return `${phone.slice(0, 6)}${'*'.repeat(Math.max(0, phone.length - 10))}${phone.slice(-4)}`;
}

export function maskAccount(acct: string): string {
  if (acct.length <= 4) return acct;
  return `${'•'.repeat(Math.min(8, acct.length - 4))}${acct.slice(-4)}`;
}

export function fileSize(kb: number, lang: Lang = 'en'): string {
  const s = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`;
  return localiseDigits(s, lang);
}

export const format = {
  money,
  moneyDual,
  number: formatNumber,
  pct,
  date,
  time,
  dateTime,
  relativeTime,
  daysLabel,
  toBanglaDigits,
  localiseDigits,
  initials,
  anonymiseName,
  maskPhone,
  maskAccount,
  fileSize,
  setUsdRate,
  getUsdRate,
  toUsd,
  fromUsd,
};

export default format;
