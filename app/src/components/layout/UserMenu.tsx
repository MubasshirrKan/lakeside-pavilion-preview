import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, ShieldCheck, UserRound, Wallet, Building2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { STAFF_ACCOUNTS, useSession } from '@/lib/session';
import type { AdminRole, UserRole } from '@/data/types';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { CurrencyToggle, LangToggle, ThemeToggle } from '@/components/ui/Toggles';

export interface UserMenuProps {
  /** Override display name / avatar (feature agents can pass the User record) */
  name?: string;
  avatarUrl?: string;
  /** Extra menu items rendered above sign-out */
  extra?: ReactNode;
  /** Show the dev role switcher (default true) */
  devSwitcher?: boolean;
  compact?: boolean;
  className?: string;
}

export function UserMenu({ name, avatarUrl, extra, devSwitcher = true, compact, className }: UserMenuProps) {
  const { t } = useT();
  const navigate = useNavigate();
  const { session, role, adminRole, signOut, switchRole, signInAsStaff } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const displayName = name ?? session?.name ?? 'Guest';
  const roleLabel = role ? t(`user.roles.${role}`) : '';

  const pick = (r: UserRole, ar?: AdminRole) => {
    switchRole(r, ar);
    setOpen(false);
    navigate(r === 'admin' ? '/admin' : r === 'owner' ? '/owner' : '/');
  };

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('user.profile')}
        className={cn('flex items-center gap-2 rounded-pill border border-transparent p-0.5 pr-1 hover:bg-surface-2 focus-visible:outline-none focus-visible:shadow-focus', !compact && 'sm:pr-2.5')}
      >
        <Avatar name={displayName} src={avatarUrl} size="sm" />
        {!compact && (
          <span className="hidden flex-col items-start leading-tight sm:flex">
            <span className="max-w-[120px] truncate text-sm font-medium text-text">{displayName}</span>
            <span className="text-2xs text-text-3">{role === 'admin' && adminRole ? t(`admin.roles.${adminRole}`) : roleLabel}</span>
          </span>
        )}
        <ChevronDown className="hidden size-3.5 text-text-3 sm:block" aria-hidden />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-lg border border-line bg-surface shadow-lg lp-fade-up">
          <div className="flex items-center gap-3 border-b border-line bg-surface-2/60 px-4 py-3">
            <Avatar name={displayName} src={avatarUrl} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-text">{displayName}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                {role && <Badge tone={role === 'admin' ? 'accent' : role === 'owner' ? 'gold' : 'brand'} size="sm">{roleLabel}</Badge>}
                {role === 'admin' && adminRole && <span className="truncate text-2xs text-text-3">{t(`admin.roles.${adminRole}`)}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <LangToggle size="sm" />
            <CurrencyToggle size="sm" />
            <ThemeToggle size="sm" />
          </div>

          <div className="py-1.5">
            {role !== 'admin' ? (
              <>
                <MenuLink to="/settings" icon={<Settings />} onClick={() => setOpen(false)}>{t('nav.settings')}</MenuLink>
                <MenuLink to="/settings/security" icon={<ShieldCheck />} onClick={() => setOpen(false)}>{t('nav.security')}</MenuLink>
              </>
            ) : (
              <MenuLink to="/admin/settings" icon={<Settings />} onClick={() => setOpen(false)}>{t('admin.settings')}</MenuLink>
            )}
            {extra}
          </div>

          {devSwitcher && (
            <div className="border-t border-line px-4 py-3">
              <p className="mb-2 text-2xs font-semibold uppercase tracking-[0.12em] text-text-3">{t('user.devSwitcher')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                <RoleButton active={role === 'investor'} icon={<Wallet />} onClick={() => pick('investor')}>{t('user.roles.investor')}</RoleButton>
                <RoleButton active={role === 'owner'} icon={<Building2 />} onClick={() => pick('owner')}>{t('user.roles.owner')}</RoleButton>
                <RoleButton active={role === 'admin'} icon={<UserRound />} onClick={() => pick('admin', adminRole ?? 'super_admin')}>{t('user.roles.admin')}</RoleButton>
              </div>
              {role === 'admin' && (
                <select
                  aria-label={t('auth.staffPicker')}
                  value={STAFF_ACCOUNTS.some((s) => s.userId === session?.userId) ? session?.userId : STAFF_ACCOUNTS[0].userId}
                  onChange={(e) => {
                    // Switching the person switches the data-layer actor too (lib/session syncs auth.signIn).
                    signInAsStaff(e.target.value);
                    setOpen(false);
                    navigate('/admin');
                  }}
                  className="mt-2 h-8 w-full rounded-sm border border-line bg-surface px-2 text-xs text-text focus:outline-none focus:shadow-focus"
                >
                  {STAFF_ACCOUNTS.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name} — {t(`admin.roles.${s.adminRole}`)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="border-t border-line py-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                signOut();
                setOpen(false);
                navigate('/login');
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-danger hover:bg-danger-soft focus-visible:outline-none focus-visible:bg-danger-soft"
            >
              <LogOut className="size-4" aria-hidden />
              {t('auth.logout')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon, children, onClick }: { to: string; icon: ReactNode; children: ReactNode; onClick?: () => void }) {
  return (
    <Link to={to} role="menuitem" onClick={onClick} className="flex items-center gap-2.5 px-4 py-2 text-sm text-text-2 hover:bg-surface-2 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:bg-surface-2">
      <span className="inline-flex text-text-3 [&>svg]:size-4" aria-hidden>{icon}</span>
      {children}
    </Link>
  );
}

function RoleButton({ active, icon, children, onClick }: { active: boolean; icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn('flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-2xs font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus', active ? 'border-brand bg-brand-soft text-brand' : 'border-line text-text-2 hover:border-line-strong hover:text-text')}>
      <span className="inline-flex [&>svg]:size-4" aria-hidden>{icon}</span>
      {children}
    </button>
  );
}
