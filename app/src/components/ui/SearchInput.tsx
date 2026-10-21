import { forwardRef, useEffect, useState, type InputHTMLAttributes } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { controlBase, controlSize, type ControlSize } from './Field';

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange' | 'value'> {
  value: string;
  onChange: (value: string) => void;
  /** Debounce ms for onChange (0 = immediate) */
  debounce?: number;
  size?: ControlSize;
  wrapperClassName?: string;
  /** Show ⌘K hint */
  shortcutHint?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onChange, debounce = 0, size = 'md', className, wrapperClassName, placeholder, shortcutHint, ...rest },
  ref,
) {
  const { t } = useT();
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  useEffect(() => {
    if (debounce === 0) return;
    const id = window.setTimeout(() => {
      if (local !== value) onChange(local);
    }, debounce);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local, debounce]);

  const set = (v: string) => {
    setLocal(v);
    if (debounce === 0) onChange(v);
  };

  return (
    <div className={cn('relative flex items-center', wrapperClassName)} role="search">
      <Search className="pointer-events-none absolute left-3 size-4 text-text-3" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={local}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && local) {
            e.preventDefault();
            set('');
          }
        }}
        placeholder={placeholder ?? t('common.search')}
        aria-label={rest['aria-label'] ?? placeholder ?? t('common.search')}
        className={cn(controlBase, controlSize[size], 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden', className)}
        {...rest}
      />
      {local ? (
        <button type="button" onClick={() => set('')} aria-label={t('common.clear')} className="absolute right-2 inline-flex size-6 items-center justify-center rounded-xs text-text-3 hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:shadow-focus">
          <X className="size-3.5" />
        </button>
      ) : (
        shortcutHint && <kbd className="pointer-events-none absolute right-2.5 hidden rounded-xs border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-2xs text-text-3 sm:inline-block">{shortcutHint}</kbd>
      )}
    </div>
  );
});
