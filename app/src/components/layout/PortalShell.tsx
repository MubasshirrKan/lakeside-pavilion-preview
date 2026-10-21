import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Bell, Menu, MoreHorizontal, PanelLeftClose, PanelLeftOpen, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { useSession } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { SearchInput } from '@/components/ui/SearchInput';
import { CurrencyToggle, LangToggle, ThemeToggle } from '@/components/ui/Toggles';
import { BrandLockup, BrandMark } from './Brand';
import { SITE_URL } from '@/lib/config';
import { SideNav } from './SideNav';
import { UserMenu } from './UserMenu';
import { filterPortalNav, type NavGroup } from './nav';

export interface PortalShellProps {
  children?: ReactNode;
  /** Top-bar search; defaults to a simple SearchInput bound to `onSearch` */
  search?: ReactNode;
  onSearch?: (q: string) => void;
  /** Notification bell slot (e.g. <NotificationBell />). Default: plain bell linking to /notifications */
  notifications?: ReactNode;
  /** Cart button slot (e.g. <CartButton />). Default: plain cart link */
  cart?: ReactNode;
  /** Ticker strip rendered under the top bar */
  ticker?: ReactNode;
  /** Badge counts keyed by NavItem.countKey */
  counts?: Record<string, number>;
  /** Override nav groups (defaults to portalNav filtered by role) */
  nav?: NavGroup[];
  /** Floating elements (chat widget, voice orb) */
  overlay?: ReactNode;
  userName?: string;
  userAvatarUrl?: string;
  /** Hide max-width constraint for wide pages (trade desk) */
  fluid?: boolean;
}

const COLLAPSE_KEY = 'lp.portal.navCollapsed';

export function PortalShell({ children, search, onSearch, notifications, cart, ticker, counts, nav, overlay, userName, userAvatarUrl, fluid }: PortalShellProps) {
  const { t } = useT();
  const { role } = useSession();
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

  const groups = nav ?? filterPortalNav(role);
  const mobileItems = groups.flatMap((g) => g.items).filter((i) => i.mobile).slice(0, 4);

  const bell = notifications ?? (
    <NavLink to="/notifications" aria-label={t('nav.notifications')} className={({ isActive }) => cn('relative inline-flex size-10 items-center justify-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:shadow-focus', isActive && 'text-brand')}>
      <Bell className="size-[18px]" />
      {counts?.notifications ? <span className="absolute right-2 top-2 size-2 rounded-full bg-danger ring-2 ring-surface" aria-hidden /> : null}
    </NavLink>
  );
  const cartBtn = cart ?? (
    <NavLink to="/cart" aria-label={t('nav.cart')} className={({ isActive }) => cn('relative inline-flex size-10 items-center justify-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text hover:no-underline focus-visible:outline-none focus-visible:shadow-focus', isActive && 'text-brand')}>
      <ShoppingCart className="size-[18px]" />
      {counts?.cart ? (
        <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-brand px-1 text-2xs font-semibold text-on-brand tabular">{counts.cart}</span>
      ) : null}
    </NavLink>
  );

  return (
    <div className="flex min-h-svh bg-bg">
      {/* Desktop side nav */}
      <aside
        className={cn('sticky top-0 hidden h-svh shrink-0 flex-col border-r border-line bg-nav transition-[width] duration-200 lg:flex', collapsed ? 'w-[var(--sidenav-w-collapsed)]' : 'w-[var(--sidenav-w)]')}
      >
        <div className={cn('flex h-[var(--topbar-h)] items-center border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
          {collapsed ? <a href={SITE_URL} aria-label={t('app.name')}><BrandMark /></a> : <BrandLockup href={SITE_URL} subtitle={role === 'owner' ? t('app.ownerPortal') : t('app.portal')} />}
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin px-2 py-4">
          <SideNav groups={groups} collapsed={collapsed} counts={counts} />
        </div>
        <div className={cn('border-t border-line p-2', collapsed ? 'flex justify-center' : 'flex items-center justify-between')}>
          {!collapsed && <ThemeToggle variant="segmented" size="sm" />}
          <Button variant="ghost" size="sm" iconOnly aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!collapsed} onClick={() => setCollapsed((c) => !c)} icon={collapsed ? <PanelLeftOpen /> : <PanelLeftClose />} />
        </div>
      </aside>

      {/* Mobile nav drawer */}
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} side="left" size="sm" title={<BrandLockup subtitle={t('app.portal')} />} bodyClassName="px-2 py-3">
        <SideNav groups={groups} counts={counts} onNavigate={() => setMobileOpen(false)} />
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-2 pt-4">
          <LangToggle size="sm" />
          <CurrencyToggle size="sm" />
          <ThemeToggle size="sm" />
        </div>
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
          <div className="flex h-[var(--topbar-h)] items-center gap-2 px-3 sm:px-4 lg:px-6">
            <Button variant="ghost" size="md" iconOnly aria-label={t('nav.menu')} onClick={() => setMobileOpen(true)} icon={<Menu />} className="lg:hidden" />
            <div className="lg:hidden">
              <BrandLockup href={SITE_URL} compact />
            </div>
            <div className="mx-auto hidden w-full max-w-xl md:block">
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
                  placeholder={t('common.search')}
                />
              )}
            </div>
            <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
              <div className="hidden items-center gap-1 xl:flex">
                <LangToggle size="sm" />
                <CurrencyToggle size="sm" />
              </div>
              <ThemeToggle size="md" className="hidden sm:inline-flex" />
              {cartBtn}
              {bell}
              <UserMenu name={userName} avatarUrl={userAvatarUrl} />
            </div>
          </div>
          {ticker && <div className="h-[var(--ticker-h)]">{ticker}</div>}
        </header>

        {/* Content */}
        <main id="main" className={cn('flex-1 px-4 py-5 pb-[calc(var(--bottombar-h)+1.5rem)] sm:px-6 sm:py-6 lg:px-8 lg:pb-24', !fluid && 'mx-auto w-full max-w-[1440px]')}>
          {children ?? <Outlet />}
        </main>

        {/* Mobile bottom tab bar */}
        <nav aria-label={t('nav.menu')} className="fixed inset-x-0 bottom-0 z-40 grid h-[var(--bottombar-h)] grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const count = item.countKey ? counts?.[item.countKey] : undefined;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('relative flex flex-col items-center justify-center gap-1 text-2xs font-medium hover:no-underline focus-visible:outline-none focus-visible:bg-surface-2', isActive ? 'text-brand' : 'text-text-3')}>
                {({ isActive }) => (
                  <>
                    <span className={cn('inline-flex h-7 w-12 items-center justify-center rounded-pill transition-colors', isActive && 'bg-brand-soft')}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="truncate px-1">{t(item.labelKey)}</span>
                    {count ? <span className="absolute right-3 top-1 size-2 rounded-full bg-danger" aria-hidden /> : null}
                  </>
                )}
              </NavLink>
            );
          })}
          <button type="button" onClick={() => setMobileOpen(true)} className="flex flex-col items-center justify-center gap-1 text-2xs font-medium text-text-3 focus-visible:outline-none focus-visible:bg-surface-2">
            <span className="inline-flex h-7 w-12 items-center justify-center rounded-pill">
              <MoreHorizontal className="size-5" aria-hidden />
            </span>
            <span>{t('nav.more')}</span>
          </button>
        </nav>
      </div>
      {overlay}
    </div>
  );
}
