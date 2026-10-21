// Script detection for mixed-language transcripts and chat bubbles.

import type { Lang } from '@/data/types';

const BENGALI = /[ঀ-৿]/g;
const LATIN = /[A-Za-z]/g;

/** 'bn' when Bengali script dominates, 'en' when Latin dominates, undefined when neither/unknown. */
export function detectScriptLang(text: string): Lang | undefined {
  if (!text) return undefined;
  const bn = (text.match(BENGALI) ?? []).length;
  const en = (text.match(LATIN) ?? []).length;
  if (bn === 0 && en === 0) return undefined;
  return bn >= en ? 'bn' : 'en';
}

/** Font stack that renders Latin with the UI face and Bengali glyphs with Noto Sans Bengali in the same line. */
export const MIXED_FONT_STACK = "var(--font-ui), 'Noto Sans Bengali', system-ui, sans-serif";
