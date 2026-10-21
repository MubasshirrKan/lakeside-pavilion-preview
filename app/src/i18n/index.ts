export { en, type Dictionary } from './en';
export { bn, type Translation } from './bn';
export { toBanglaDigits, toLatinDigits, localizeDigits } from './digits';
export { PrefsProvider, usePrefs, getStoredPrefs, LangOverrideContext, type Prefs, type PrefsContextValue, type ThemePref, type ResolvedTheme } from './prefs';
export { useT, translate, type TKey, type TVars, type TFunction } from './useT';
