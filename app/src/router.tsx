// Route table (see ARCHITECTURE.md). Feature agents replace the page files; keep the paths.
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom';
import { PortalShell } from '@/components/layout/PortalShell';
import { AdminShell } from '@/components/layout/AdminShell';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { useSession } from '@/lib/session';
import { useAdminCounts, usePortalCounts } from '@/data';
import type { UserRole } from '@/data/types';

// ---------- Shells with live nav badge counts ----------

/** PortalShell fed with the signed-in user's queue counts (cart lines, pending orders, awaiting payments, paperwork actions, unread notifications). */
function PortalShellWithCounts() {
  const { userId } = useSession();
  const counts = usePortalCounts(userId);
  return <PortalShell counts={counts ? { cart: counts.cart, orders: counts.orders, payments: counts.payments, paperwork: counts.paperwork, notifications: counts.notifications, notices: counts.notices } : undefined} />;
}

/** AdminShell fed with queue sizes (registrations, KYC, payments, sell-backs, paperwork, new leads, moderation). */
function AdminShellWithCounts() {
  const counts = useAdminCounts();
  return <AdminShell counts={{ ...counts }} />;
}

// ---------- Guards ----------

function RequireAuth({ children }: { children?: ReactNode }) {
  const { isAuthenticated } = useSession();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children ?? <Outlet />}</>;
}

function RequireRole({ roles, redirect = '/', children }: { roles: UserRole[]; redirect?: string; children?: ReactNode }) {
  const { role } = useSession();
  if (!role || !roles.includes(role)) return <Navigate to={redirect} replace />;
  return <>{children ?? <Outlet />}</>;
}

function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { isAuthenticated, role } = useSession();
  if (isAuthenticated) return <Navigate to={role === 'admin' ? '/admin' : '/'} replace />;
  return <>{children}</>;
}

function PageFallback() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy>
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </div>
  );
}

function RouteError() {
  return <ErrorState onRetry={() => window.location.reload()} />;
}

const lazyPage = (loader: () => Promise<{ default: React.ComponentType }>) => {
  const C = lazy(loader);
  return (
    <Suspense fallback={<PageFallback />}>
      <C />
    </Suspense>
  );
};

// ---------- Portal pages ----------
const p = {
  Login: () => import('@/portal/pages/LoginPage'),
  Register: () => import('@/portal/pages/RegisterPage'),
  Dashboard: () => import('@/portal/pages/DashboardPage'),
  Market: () => import('@/portal/pages/MarketPage'),
  MarketDetail: () => import('@/portal/pages/MarketDetailPage'),
  Trade: () => import('@/portal/pages/TradePage'),
  Cart: () => import('@/portal/pages/CartPage'),
  Orders: () => import('@/portal/pages/OrdersPage'),
  OrderDetail: () => import('@/portal/pages/OrderDetailPage'),
  Payments: () => import('@/portal/pages/PaymentsPage'),
  PaymentDetail: () => import('@/portal/pages/PaymentDetailPage'),
  Holdings: () => import('@/portal/pages/HoldingsPage'),
  BuyUnit: () => import('@/portal/pages/BuyUnitPage'),
  BuyUnitDetail: () => import('@/portal/pages/BuyUnitDetailPage'),
  Paperwork: () => import('@/portal/pages/PaperworkPage'),
  Reports: () => import('@/portal/pages/ReportsPage'),
  Affiliate: () => import('@/portal/pages/AffiliatePage'),
  Community: () => import('@/portal/pages/CommunityPage'),
  Notices: () => import('@/portal/pages/NoticesPage'),
  Elections: () => import('@/portal/pages/ElectionsPage'),
  Leaderboard: () => import('@/portal/pages/LeaderboardPage'),
  Notifications: () => import('@/portal/pages/NotificationsPage'),
  Settings: () => import('@/portal/pages/SettingsPage'),
  Security: () => import('@/portal/pages/SecurityPage'),
  Support: () => import('@/portal/pages/SupportPage'),
  Guide: () => import('@/portal/pages/GuidePage'),
  Contact: () => import('@/portal/pages/ContactPage'),
  Owner: () => import('@/portal/pages/OwnerPage'),
  OwnerUnitDetail: () => import('@/portal/pages/OwnerUnitDetailPage'),
  OwnerServiceCharges: () => import('@/portal/pages/OwnerServiceChargesPage'),
  OwnerMaintenance: () => import('@/portal/pages/OwnerMaintenancePage'),
  OwnerDocuments: () => import('@/portal/pages/OwnerDocumentsPage'),
  NotFound: () => import('@/portal/pages/NotFoundPage'),
};

// ---------- Admin pages ----------
const a = {
  Overview: () => import('@/admin/pages/OverviewPage'),
  Registrations: () => import('@/admin/pages/RegistrationsPage'),
  Kyc: () => import('@/admin/pages/KycPage'),
  KycDetail: () => import('@/admin/pages/KycDetailPage'),
  Payments: () => import('@/admin/pages/PaymentsPage'),
  PaymentDetail: () => import('@/admin/pages/PaymentDetailPage'),
  Pricing: () => import('@/admin/pages/PricingPage'),
  Inventory: () => import('@/admin/pages/InventoryPage'),
  Trades: () => import('@/admin/pages/TradesPage'),
  Rules: () => import('@/admin/pages/RulesPage'),
  AffiliateRules: () => import('@/admin/pages/AffiliateRulesPage'),
  Properties: () => import('@/admin/pages/PropertiesPage'),
  PropertyDetail: () => import('@/admin/pages/PropertyDetailPage'),
  Paperwork: () => import('@/admin/pages/PaperworkPage'),
  PaperworkDetail: () => import('@/admin/pages/PaperworkDetailPage'),
  Affiliate: () => import('@/admin/pages/AffiliatePage'),
  News: () => import('@/admin/pages/NewsPage'),
  Notices: () => import('@/admin/pages/NoticesPage'),
  Community: () => import('@/admin/pages/CommunityPage'),
  Elections: () => import('@/admin/pages/ElectionsPage'),
  Leaderboard: () => import('@/admin/pages/LeaderboardPage'),
  Notifications: () => import('@/admin/pages/NotificationsPage'),
  Leads: () => import('@/admin/pages/LeadsPage'),
  LeadDetail: () => import('@/admin/pages/LeadDetailPage'),
  Reports: () => import('@/admin/pages/ReportsPage'),
  Ai: () => import('@/admin/pages/AiPage'),
  Staff: () => import('@/admin/pages/StaffPage'),
  Audit: () => import('@/admin/pages/AuditPage'),
  Settings: () => import('@/admin/pages/SettingsPage'),
};

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <RedirectIfAuthed>
        {lazyPage(p.Login)}
      </RedirectIfAuthed>
    ),
    errorElement: <RouteError />,
  },
  { path: '/register', element: lazyPage(p.Register), errorElement: <RouteError /> },
  { path: '/_gallery', element: lazyPage(() => import('@/gallery/GalleryPage')), errorElement: <RouteError /> },

  // Portal
  {
    path: '/',
    element: (
      <RequireAuth>
        <PortalShellWithCounts />
      </RequireAuth>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, element: lazyPage(p.Dashboard) },
      { path: 'market', element: lazyPage(p.Market) },
      { path: 'market/:slug', element: lazyPage(p.MarketDetail) },
      { path: 'trade', element: lazyPage(p.Trade) },
      { path: 'cart', element: lazyPage(p.Cart) },
      { path: 'orders', element: lazyPage(p.Orders) },
      { path: 'orders/:id', element: lazyPage(p.OrderDetail) },
      { path: 'payments', element: lazyPage(p.Payments) },
      { path: 'payments/:id', element: lazyPage(p.PaymentDetail) },
      { path: 'holdings', element: lazyPage(p.Holdings) },
      { path: 'buy-unit', element: lazyPage(p.BuyUnit) },
      { path: 'buy-unit/:id', element: lazyPage(p.BuyUnitDetail) },
      { path: 'paperwork', element: lazyPage(p.Paperwork) },
      { path: 'reports', element: lazyPage(p.Reports) },
      { path: 'affiliate', element: lazyPage(p.Affiliate) },
      { path: 'community', element: lazyPage(p.Community) },
      { path: 'community/notices', element: lazyPage(p.Notices) },
      { path: 'community/elections', element: lazyPage(p.Elections) },
      { path: 'leaderboard', element: lazyPage(p.Leaderboard) },
      { path: 'notifications', element: lazyPage(p.Notifications) },
      { path: 'settings', element: lazyPage(p.Settings) },
      { path: 'settings/security', element: lazyPage(p.Security) },
      { path: 'support', element: lazyPage(p.Support) },
      { path: 'support/guide', element: lazyPage(p.Guide) },
      { path: 'contact', element: lazyPage(p.Contact) },
      {
        path: 'owner',
        element: <RequireRole roles={['owner', 'admin']} />,
        children: [
          { index: true, element: lazyPage(p.Owner) },
          { path: 'units/:id', element: lazyPage(p.OwnerUnitDetail) },
          { path: 'service-charges', element: lazyPage(p.OwnerServiceCharges) },
          { path: 'maintenance', element: lazyPage(p.OwnerMaintenance) },
          { path: 'documents', element: lazyPage(p.OwnerDocuments) },
        ],
      },
      { path: '*', element: lazyPage(p.NotFound) },
    ],
  },

  // Admin
  {
    path: '/admin',
    element: (
      <RequireAuth>
        <RequireRole roles={['admin']} redirect="/">
          <AdminShellWithCounts />
        </RequireRole>
      </RequireAuth>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, element: lazyPage(a.Overview) },
      { path: 'registrations', element: lazyPage(a.Registrations) },
      { path: 'kyc', element: lazyPage(a.Kyc) },
      { path: 'kyc/:userId', element: lazyPage(a.KycDetail) },
      { path: 'payments', element: lazyPage(a.Payments) },
      { path: 'payments/:id', element: lazyPage(a.PaymentDetail) },
      { path: 'pricing', element: lazyPage(a.Pricing) },
      { path: 'inventory', element: lazyPage(a.Inventory) },
      { path: 'trades', element: lazyPage(a.Trades) },
      { path: 'rules', element: lazyPage(a.Rules) },
      { path: 'rules/affiliate', element: lazyPage(a.AffiliateRules) },
      { path: 'properties', element: lazyPage(a.Properties) },
      { path: 'properties/:id', element: lazyPage(a.PropertyDetail) },
      { path: 'paperwork', element: lazyPage(a.Paperwork) },
      { path: 'paperwork/:purchaseId', element: lazyPage(a.PaperworkDetail) },
      { path: 'affiliate', element: lazyPage(a.Affiliate) },
      { path: 'news', element: lazyPage(a.News) },
      { path: 'notices', element: lazyPage(a.Notices) },
      { path: 'community', element: lazyPage(a.Community) },
      { path: 'elections', element: lazyPage(a.Elections) },
      { path: 'leaderboard', element: lazyPage(a.Leaderboard) },
      { path: 'notifications', element: lazyPage(a.Notifications) },
      { path: 'leads', element: lazyPage(a.Leads) },
      { path: 'leads/:id', element: lazyPage(a.LeadDetail) },
      { path: 'reports', element: lazyPage(a.Reports) },
      { path: 'ai', element: lazyPage(a.Ai) },
      { path: 'staff', element: lazyPage(a.Staff) },
      { path: 'audit', element: lazyPage(a.Audit) },
      { path: 'settings', element: lazyPage(a.Settings) },
      { path: '*', element: lazyPage(p.NotFound) },
    ],
  },
], { basename: import.meta.env.BASE_URL });
