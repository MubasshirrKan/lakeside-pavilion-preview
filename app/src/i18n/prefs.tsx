// Tiny context store for language, theme and currency, persisted to localStorage.
// Syncs <html lang> and <html data-theme>.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Currency, Lang } from '@/data/types';

export type ThemePref = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface Prefs {
  lang: Lang;
  theme: ThemePref;
  currency: Currency;
}

export interface PrefsContextValue extends Prefs {
  resolvedTheme: ResolvedTheme;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemePref) => void;
  setCurrency: (currency: Currency) => void;
  toggleLang: () => void;
  toggleTheme: () => void;
  toggleCurrency: () => void;
}

const STORAGE_KEY = 'lp.prefs.v1';

const DEFAULTS: Prefs = { lang: 'en', theme: 'light', currency: 'BDT' };

function readPrefs(): Prefs {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      lang: parsed.lang === 'bn' ? 'bn' : 'en',
      theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
      currency: parsed.currency === 'USD' ? 'USD' : 'BDT',
    };
  } catch {
    return DEFAULTS;
  }
}

function writePrefs(p: Prefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable (private mode); keep in memory */
  }
}

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const PrefsContext = createContext<PrefsContextValue | null>(null);

/** Scoped language override (used by the gallery to show EN and BN side by side). */
export const LangOverrideContext = createContext<Lang | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  const [sys, setSys] = useState<ResolvedTheme>(systemTheme);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSys(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: ResolvedTheme = prefs.theme === 'system' ? sys : prefs.theme;

  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('lang', prefs.lang);
    html.setAttribute('data-theme', resolvedTheme);
    html.style.colorScheme = resolvedTheme;
    writePrefs(prefs);
  }, [prefs, resolvedTheme]);

  // Cross-tab sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setPrefs(readPrefs());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLang = useCallback((lang: Lang) => setPrefs((p) => ({ ...p, lang })), []);
  const setTheme = useCallback((theme: ThemePref) => setPrefs((p) => ({ ...p, theme })), []);
  const setCurrency = useCallback((currency: Currency) => setPrefs((p) => ({ ...p, currency })), []);
  const toggleLang = useCallback(() => setPrefs((p) => ({ ...p, lang: p.lang === 'en' ? 'bn' : 'en' })), []);
  const toggleTheme = useCallback(
    () =>
      setPrefs((p) => {
        const current = p.theme === 'system' ? systemTheme() : p.theme;
        return { ...p, theme: current === 'dark' ? 'light' : 'dark' };
      }),
    [],
  );
  const toggleCurrency = useCallback(
    () => setPrefs((p) => ({ ...p, currency: p.currency === 'BDT' ? 'USD' : 'BDT' })),
    [],
  );

  const value = useMemo<PrefsContextValue>(
    () => ({
      ...prefs,
      resolvedTheme,
      setLang,
      setTheme,
      setCurrency,
      toggleLang,
      toggleTheme,
      toggleCurrency,
    }),
    [prefs, resolvedTheme, setLang, setTheme, setCurrency, toggleLang, toggleTheme, toggleCurrency],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used within <PrefsProvider>');
  const override = useContext(LangOverrideContext);
  return override && override !== ctx.lang ? { ...ctx, lang: override } : ctx;
}

/** Non-hook accessor for code outside React (e.g. format.ts). */
export function getStoredPrefs(): Prefs {
  return readPrefs();
}
