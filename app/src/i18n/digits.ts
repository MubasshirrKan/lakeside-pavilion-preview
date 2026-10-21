// Bangla digit conversion. Used by format.ts (data agent) when lang === 'bn'.

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Replace every Western Arabic digit (0-9) in a string with its Bangla equivalent. */
export function toBanglaDigits(s: string): string {
  let out = '';
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    out += code >= 48 && code <= 57 ? BN_DIGITS[code - 48] : ch;
  }
  return out;
}

/** Reverse conversion, handy for parsing user input typed with a Bangla keyboard. */
export function toLatinDigits(s: string): string {
  let out = '';
  for (const ch of s) {
    const idx = BN_DIGITS.indexOf(ch);
    out += idx >= 0 ? EN_DIGITS[idx] : ch;
  }
  return out;
}

/** Convert digits according to language. */
export function localizeDigits(s: string, lang: 'en' | 'bn'): string {
  return lang === 'bn' ? toBanglaDigits(s) : s;
}
