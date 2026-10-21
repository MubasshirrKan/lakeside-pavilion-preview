import { useCallback, useMemo } from 'react';
import type { Lang } from '@/data/types';
import { en, type Dictionary } from './en';
import { bn } from './bn';
import { toBanglaDigits } from './digits';
import { usePrefs } from './prefs';

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Leaves<T> = {
  [K in keyof T]: T[K] extends string ? K : Join<K, Leaves<T[K]>>;
}[keyof T];

/** Every valid dot-path key, e.g. 'nav.dashboard'. */
export type TKey = Leaves<Dictionary>;
export type TVars = Record<string, string | number>;

const dictionaries: Record<Lang, Dictionary | typeof bn> = { en, bn };

function lookup(dict: object, path: string): string | undefined {
  let node: unknown = dict;
  for (const part of path.split('.')) {
    if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Translate outside React (lang passed explicitly). */
export function translate(lang: Lang, key: TKey | string, vars?: TVars): string {
  const raw = lookup(dictionaries[lang], key) ?? lookup(en, key) ?? key;
  const out = interpolate(raw, vars);
  return lang === 'bn' ? toBanglaDigits(out) : out;
}

export type TFunction = (key: TKey | (string & {}), vars?: TVars) => string;

/**
 * useT() returns { t, lang }. t('common.save'); t('common.stepOf', { n: 2, total: 5 }).
 * In Bangla, digits inside interpolated values are converted automatically.
 */
export function useT(): { t: TFunction; lang: Lang; dict: Dictionary } {
  const { lang } = usePrefs();
  const t = useCallback<TFunction>((key, vars) => translate(lang, key, vars), [lang]);
  const dict = useMemo(() => dictionaries[lang] as Dictionary, [lang]);
  return { t, lang, dict };
}
