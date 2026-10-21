import { Languages, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import { usePrefs } from '@/i18n/prefs';
import { useT } from '@/i18n/useT';
import { Button } from './Button';

interface ToggleProps {
  className?: string;
  /** 'icon' = compact icon button; 'segmented' = two-option switch */
  variant?: 'icon' | 'segmented';
  size?: 'sm' | 'md';
}

function Segmented<V extends string>({ value, onChange, options, label, size = 'md', className }: { value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string; size?: 'sm' | 'md'; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex shrink-0 items-center rounded-md border border-line bg-surface-2 p-0.5', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value} className={cn('whitespace-nowrap rounded-sm font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus', size === 'sm' ? 'h-6 px-2 text-2xs' : 'h-7 px-2.5 text-xs', value === o.value ? 'bg-surface text-text shadow-xs' : 'text-text-2 hover:text-text')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LangToggle({ className, variant = 'segmented', size = 'md' }: ToggleProps) {
  const { lang, setLang, toggleLang } = usePrefs();
  const { t } = useT();
  if (variant === 'icon') {
    return (
      <Button variant="ghost" size={size} iconOnly aria-label={t('common.language')} title={lang === 'en' ? 'বাংলা' : 'English'} onClick={toggleLang} className={className}>
        <span className="inline-flex items-center gap-1 text-xs font-semibold">
          <Languages className="size-4" />
          <span className="sr-only sm:not-sr-only">{lang === 'en' ? 'বাং' : 'EN'}</span>
        </span>
      </Button>
    );
  }
  return <Segmented value={lang} onChange={setLang} label={t('common.language')} size={size} className={className} options={[{ value: 'en', label: 'EN' }, { value: 'bn', label: 'বাং' }]} />;
}

export function ThemeToggle({ className, variant = 'icon', size = 'md' }: ToggleProps) {
  const { resolvedTheme, setTheme, toggleTheme } = usePrefs();
  const { t } = useT();
  if (variant === 'segmented') {
    return <Segmented value={resolvedTheme} onChange={setTheme} label={t('common.theme')} size={size} className={className} options={[{ value: 'light', label: t('common.light') }, { value: 'dark', label: t('common.dark') }]} />;
  }
  return (
    <Button variant="ghost" size={size} iconOnly aria-label={t('common.theme')} aria-pressed={resolvedTheme === 'dark'} title={resolvedTheme === 'dark' ? t('common.light') : t('common.dark')} onClick={toggleTheme} className={className} icon={resolvedTheme === 'dark' ? <Sun /> : <Moon />} />
  );
}

export function CurrencyToggle({ className, variant = 'segmented', size = 'md' }: ToggleProps) {
  const { currency, setCurrency, toggleCurrency } = usePrefs();
  const { t } = useT();
  if (variant === 'icon') {
    return (
      <Button variant="ghost" size={size} iconOnly aria-label={t('common.currency')} title={currency === 'BDT' ? 'USD' : 'BDT'} onClick={toggleCurrency} className={className}>
        <span className="text-sm font-semibold tabular">{currency === 'BDT' ? '৳' : '$'}</span>
      </Button>
    );
  }
  return <Segmented value={currency} onChange={setCurrency} label={t('common.currency')} size={size} className={className} options={[{ value: 'BDT', label: '৳ BDT' }, { value: 'USD', label: '$ USD' }]} />;
}
