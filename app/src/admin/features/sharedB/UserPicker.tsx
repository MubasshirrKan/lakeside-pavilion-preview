// Searchable user/staff picker: type a name, phone or email, pick from the list.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { Avatar, Field, controlBase, controlSize, type ControlSize } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { format, usePlatform, type ID, type User } from '@/data';
import { displayName } from './helpers';

export interface UserPickerProps {
  value?: ID;
  onChange: (id: ID | undefined, user?: User) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  placeholder?: string;
  pool?: 'users' | 'staff' | 'all';
  /** Extra predicate on candidates. */
  filter?: (u: User) => boolean;
  size?: ControlSize;
  className?: string;
  disabled?: boolean;
}

export function UserPicker({ value, onChange, label, hint, error, placeholder, pool = 'users', filter, size = 'md', className, disabled }: UserPickerProps) {
  const { t, lang } = useT();
  const s = usePlatform();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const candidates = useMemo(() => {
    const list = pool === 'users' ? Object.values(s.users) : pool === 'staff' ? Object.values(s.staff) : [...Object.values(s.users), ...Object.values(s.staff)];
    return filter ? list.filter(filter) : list;
  }, [s.users, s.staff, pool, filter]);

  const selected = value ? (s.users[value] ?? s.staff[value]) : undefined;

  useEffect(() => {
    if (selected) setQuery(displayName(selected, lang));
    else if (!value) setQuery('');
  }, [selected, value, lang]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates.slice(0, 8);
    return candidates.filter((u) => u.name.toLowerCase().includes(q) || (u.nameBn ?? '').includes(q) || u.email.toLowerCase().includes(q) || u.phone.includes(q) || u.id.includes(q)).slice(0, 8);
  }, [candidates, query]);

  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <div ref={wrapRef} className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            autoComplete="off"
            disabled={disabled}
            className={cn(controlBase, controlSize[size], 'pl-9 pr-9')}
            placeholder={placeholder ?? t('adminB.shared.pickUser')}
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              if (value) onChange(undefined);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && open && matches[0]) {
                e.preventDefault();
                onChange(matches[0].id, matches[0]);
                setOpen(false);
              }
            }}
          />
          {(value || query) && !disabled && (
            <button
              type="button"
              aria-label={t('common.clear')}
              className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-xs text-text-3 hover:bg-surface-2 hover:text-text"
              onClick={() => {
                setQuery('');
                onChange(undefined);
                setOpen(false);
              }}
            >
              <X className="size-3.5" />
            </button>
          )}
          {open && !disabled && (
            <ul role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-line bg-surface p-1 shadow-md">
              {matches.length === 0 && <li className="px-3 py-2 text-xs text-text-3">{t('common.noResults')}</li>}
              {matches.map((u) => (
                <li key={u.id} role="option" aria-selected={u.id === value}>
                  <button
                    type="button"
                    className={cn('flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-surface-2', u.id === value && 'bg-brand-soft')}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange(u.id, u);
                      setQuery(displayName(u, lang));
                      setOpen(false);
                    }}
                  >
                    <Avatar name={u.name} src={u.avatarUrl} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-text">{displayName(u, lang)}</span>
                      <span className="block truncate text-2xs text-text-3">
                        {format.maskPhone(u.phone)} · {u.email}
                      </span>
                    </span>
                    {u.role === 'admin' && u.adminRole && <span className="text-2xs text-text-3">{t(`admin.roles.${u.adminRole}`)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}
