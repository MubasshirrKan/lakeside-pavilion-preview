// Navigation tables for the portal and admin shells. Labels are i18n keys.
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Coins,
  CreditCard,
  FileSignature,
  FileText,
  Gavel,
  Gift,
  HelpCircle,
  Home,
  KeyRound,
  LayoutDashboard,
  LineChart,
  Megaphone,
  MessageSquare,
  Newspaper,
  Receipt,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { AdminRole, UserRole } from '@/data/types';
import type { TKey } from '@/i18n/useT';

export interface NavItem {
  to: string;
  labelKey: TKey;
  icon: LucideIcon;
  end?: boolean;
  /** Only shown for these portal roles (default: all) */
  roles?: UserRole[];
  /** Admin: only shown for these admin roles (default: all) */
  visibleFor?: AdminRole[];
  /** Badge count slot key — shells accept a `counts` prop keyed by this */
  countKey?: string;
  /** Show in the mobile bottom tab bar */
  mobile?: boolean;
}

export interface NavGroup {
  labelKey: TKey;
  items: NavItem[];
}

export const portalNav: NavGroup[] = [
  {
    labelKey: 'nav.home',
    items: [
      { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true, mobile: true },
      { to: '/market', labelKey: 'nav.market', icon: Store, mobile: true },
      { to: '/trade', labelKey: 'nav.trade', icon: LineChart, mobile: true },
      { to: '/holdings', labelKey: 'nav.holdings', icon: Wallet, mobile: true },
    ],
  },
  {
    labelKey: 'nav.invest',
    items: [
      { to: '/orders', labelKey: 'nav.orders', icon: ClipboardList, countKey: 'orders' },
      { to: '/payments', labelKey: 'nav.payments', icon: CreditCard, countKey: 'payments' },
      { to: '/buy-unit', labelKey: 'nav.buyUnit', icon: Building2 },
      { to: '/paperwork', labelKey: 'nav.paperwork', icon: FileSignature, countKey: 'paperwork' },
      { to: '/reports', labelKey: 'nav.reports', icon: FileText },
      { to: '/affiliate', labelKey: 'nav.affiliate', icon: Gift },
    ],
  },
  {
    labelKey: 'nav.owner',
    items: [
      { to: '/owner', labelKey: 'nav.ownerUnits', icon: Home, end: true, roles: ['owner'] },
      { to: '/owner/service-charges', labelKey: 'nav.serviceCharges', icon: Receipt, roles: ['owner'] },
      { to: '/owner/maintenance', labelKey: 'nav.maintenance', icon: Wrench, roles: ['owner'] },
      { to: '/owner/documents', labelKey: 'nav.documents', icon: FileText, roles: ['owner'] },
    ],
  },
  {
    labelKey: 'nav.community',
    items: [
      { to: '/community', labelKey: 'nav.community', icon: MessageSquare, end: true },
      { to: '/community/notices', labelKey: 'nav.notices', icon: Megaphone },
      { to: '/community/elections', labelKey: 'nav.elections', icon: Vote },
      { to: '/leaderboard', labelKey: 'nav.leaderboard', icon: Trophy },
    ],
  },
  {
    labelKey: 'nav.account',
    items: [
      { to: '/notifications', labelKey: 'nav.notifications', icon: Bell, countKey: 'notifications' },
      { to: '/settings', labelKey: 'nav.settings', icon: Settings },
      { to: '/support', labelKey: 'nav.support', icon: HelpCircle },
    ],
  },
];

export const adminNav: NavGroup[] = [
  {
    labelKey: 'admin.groups.overview',
    items: [{ to: '/admin', labelKey: 'admin.overview', icon: LayoutDashboard, end: true }],
  },
  {
    labelKey: 'admin.groups.compliance',
    items: [
      { to: '/admin/registrations', labelKey: 'admin.registrations', icon: UserPlus, visibleFor: ['super_admin', 'compliance', 'support'], countKey: 'registrations' },
      { to: '/admin/kyc', labelKey: 'admin.kyc', icon: UserCheck, visibleFor: ['super_admin', 'compliance'], countKey: 'kyc' },
      { to: '/admin/audit', labelKey: 'admin.audit', icon: ShieldCheck, visibleFor: ['super_admin', 'compliance'] },
    ],
  },
  {
    labelKey: 'admin.groups.finance',
    items: [
      { to: '/admin/payments', labelKey: 'admin.payments', icon: BadgeCheck, visibleFor: ['super_admin', 'finance'], countKey: 'payments' },
      { to: '/admin/pricing', labelKey: 'admin.pricing', icon: Coins, visibleFor: ['super_admin', 'finance'] },
      { to: '/admin/inventory', labelKey: 'admin.inventory', icon: Boxes, visibleFor: ['super_admin', 'finance', 'property_manager'] },
      { to: '/admin/trades', labelKey: 'admin.trades', icon: Activity, visibleFor: ['super_admin', 'finance'], countKey: 'trades' },
      { to: '/admin/rules', labelKey: 'admin.rules', icon: Scale, visibleFor: ['super_admin', 'finance', 'compliance'] },
    ],
  },
  {
    labelKey: 'admin.groups.property',
    items: [
      { to: '/admin/properties', labelKey: 'admin.properties', icon: Building2, visibleFor: ['super_admin', 'property_manager'] },
      { to: '/admin/paperwork', labelKey: 'admin.paperwork', icon: ClipboardCheck, visibleFor: ['super_admin', 'property_manager', 'support'], countKey: 'paperwork' },
      { to: '/admin/notices', labelKey: 'admin.notices', icon: Megaphone, visibleFor: ['super_admin', 'property_manager', 'community_moderator'] },
      { to: '/admin/news', labelKey: 'admin.news', icon: Newspaper, visibleFor: ['super_admin', 'property_manager', 'community_moderator'] },
    ],
  },
  {
    labelKey: 'admin.groups.growth',
    items: [
      { to: '/admin/leads', labelKey: 'admin.leads', icon: Users, visibleFor: ['super_admin', 'support'], countKey: 'leads' },
      { to: '/admin/affiliate', labelKey: 'admin.affiliate', icon: Gift, visibleFor: ['super_admin', 'finance'] },
      { to: '/admin/notifications', labelKey: 'admin.notifications', icon: Bell, visibleFor: ['super_admin', 'support'] },
    ],
  },
  {
    labelKey: 'admin.groups.community',
    items: [
      { to: '/admin/community', labelKey: 'admin.community', icon: MessageSquare, visibleFor: ['super_admin', 'community_moderator'], countKey: 'moderation' },
      { to: '/admin/elections', labelKey: 'admin.elections', icon: Gavel, visibleFor: ['super_admin', 'community_moderator'] },
      { to: '/admin/leaderboard', labelKey: 'admin.leaderboard', icon: Trophy, visibleFor: ['super_admin', 'community_moderator'] },
    ],
  },
  {
    labelKey: 'admin.groups.operations',
    items: [
      { to: '/admin/reports', labelKey: 'admin.reports', icon: BarChart3, visibleFor: ['super_admin', 'finance', 'compliance'] },
      { to: '/admin/ai', labelKey: 'admin.ai', icon: Bot, visibleFor: ['super_admin', 'finance', 'compliance', 'property_manager'] },
    ],
  },
  {
    labelKey: 'admin.groups.system',
    items: [
      { to: '/admin/staff', labelKey: 'admin.staff', icon: KeyRound, visibleFor: ['super_admin'] },
      { to: '/admin/settings', labelKey: 'admin.settings', icon: Settings, visibleFor: ['super_admin'] },
    ],
  },
];

export const CART_ICON = ShoppingCart;

export function filterPortalNav(role: UserRole | null): NavGroup[] {
  return portalNav
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || (role !== null && i.roles.includes(role))) }))
    .filter((g) => g.items.length > 0);
}

export function filterAdminNav(adminRole: AdminRole | null, groups: NavGroup[] = adminNav): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.visibleFor || (adminRole !== null && i.visibleFor.includes(adminRole))) }))
    .filter((g) => g.items.length > 0);
}
