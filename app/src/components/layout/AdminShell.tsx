import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Bell, ExternalLink, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { useSession } from '@/lib/session';
import type { AdminRole } from '@/data/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { SearchInput } from '@/components/ui/SearchInput';
import { CurrencyToggle, LangToggle, ThemeToggle } from '@/components/ui/Toggles';
import { BrandLockup, BrandMark } from './Brand';
import { SideNav } from './SideNav';
import { UserMenu } from './UserMenu';
import { adminNav, filterAdminNav, type NavGroup } from './nav';

export interface AdminShellProps {
  children?: ReactNode;
  /** Global search slot; defaults to SearchInput bound to onSearch */
  search?: ReactNode;
  onSearch?: (q: string) => void;
  /** Alerts bell slot (e.g. queue alerts popover) */
  alerts?: ReactNode;
  alertCount?: number;
  /** Badge counts keyed by NavItem.countKey (pending KYC, payments…) */
  counts?: Record<string, number>;
  /** Override nav; items carry `visibleFor: AdminRole[]` */
  nav?: NavGroup[];
  /** Override role used for visibility (defaults to session.adminRole) */
  adminRole?: AdminRole;
  /** Environment badge text (default "Management Console") */
  environment?: ReactNode;
  overlay?: ReactNode;
  userName?: string;
  userAvatarUrl?: string;
}

const COLLAPSE_KEY = 'lp.admin.navCollapsed';

export function AdminShell({ children, search, onSearch, alerts, alertCount, counts, nav, adminRole: roleProp, environment, overlay, userName, userAvatarUrl }: AdminShellProps) {
  const { t } = useT();
  const { adminRole: sessionRole } = useSession();
  const adminRole = roleProp ?? sessionRole;
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [q, setQ] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const groups = filterAdminNav(adminRole, nav ?? adminNav);

  const alertsNode = alerts ?? (
    <Link to="/admin/notifications" aria-label={t('admin.alerts')} className="relative inline-flex size-9 items-center justify-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:shadow-focus">
      <Bell className="size-[18px]" />
      {alertCount ? <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-danger px-1 text-2xs font-semibold text-white tabular">{alertCount > 99 ? '99+' : alertCount}</span> : null}
    </Link>
  );

  const envBadge = (
    <Badge tone="accent" variant="soft" size="sm" dot className="font-semibold uppercase tracking-wider">
      {environment ?? t('admin.environment')}
    </Badge>
  );

  return (
    <div className="flex min-h-svh bg-bg">
      <aside className={cn('sticky top-0 hidden h-svh shrink-0 flex-col border-r border-line bg-nav transition-[width] duration-200 lg:flex', collapsed ? 'w-[var(--sidenav-w-collapsed)]' : 'w-[var(--sidenav-w)]')}>
        <div className={cn('flex h-[var(--topbar-h)] items-center border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
          {collapsed ? <BrandMark /> : <BrandLockup to="/admin" subtitle={t('app.console')} />}
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin px-2 py-3">
          <SideNav groups={groups} collapsed={collapsed} dense counts={counts} />
        </div>
        <div className={cn('border-t border-line p-2', collapsed ? 'flex justify-center' : 'flex items-center justify-between')}>
          {!collapsed && (
            <Link to="/" className="inline-flex items-center gap-1.5 rounded-sm px-2 text-xs text-text-3 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:shadow-focus">
              <ExternalLink className="size-3.5" />
              {t('app.portal')}
            </Link>
          )}
          <Button variant="ghost" size="sm" iconOnly aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!collapsed} onClick={() => setCollapsed((c) => !c)} icon={collapsed ? <PanelLeftOpen /> : <PanelLeftClose />} />
        </div>
      </aside>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} side="left" size="sm" title={<BrandLockup to="/admin" subtitle={t('app.console')} />} bodyClassName="px-2 py-3">
        <SideNav groups={groups} dense counts={counts} onNavigate={() => setMobileOpen(false)} />
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-2 pt-4">
          <LangToggle size="sm" />
          <CurrencyToggle size="sm" />
          <ThemeToggle size="sm" />
        </div>
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
          <div className="flex h-[var(--topbar-h)] items-center gap-2 px-3 sm:px-4 lg:px-6">
            <Button variant="ghost" size="md" iconOnly aria-label={t('nav.menu')} onClick={() => setMobileOpen(true)} icon={<Menu />} className="lg:hidden" />
            <div className="flex items-center gap-2 lg:hidden">
              <BrandLockup to="/admin" compact />
            </div>
            <div className="hidden sm:block">{envBadge}</div>
            <div className="mx-auto hidden w-full max-w-2xl md:block">
              {search ?? (
                <SearchInput
                  value={q}
                  onChange={(v) => {
                    setQ(v);
                    onSearch?.(v);
                  }}
                  debounce={200}
                  size="sm"
                  shortcutHint="⌘K"
                  placeholder={t('admin.globalSearch')}
                />
              )}
            </div>
            <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
              <div className="hidden items-center gap-1 xl:flex">
                <LangToggle size="sm" />
                <CurrencyToggle size="sm" />
              </div>
              <ThemeToggle size="sm" className="hidden sm:inline-flex" />
              {alertsNode}
              <UserMenu name={userName} avatarUrl={userAvatarUrl} />
            </div>
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:pb-24">
          <div className="mb-3 sm:hidden">{envBadge}</div>
          {children ?? <Outlet />}
        </main>
      </div>
      {overlay}
    </div>
  );
}
