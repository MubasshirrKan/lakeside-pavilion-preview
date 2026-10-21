import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, BadgeCheck, Boxes, Coins, Landmark, Scale, ShoppingCart, TrendingDown, TrendingUp, UserCheck, UserPlus, Users, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, EmptyState, KpiTile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { useAdminKpis, usePlatform, useReady, type AdminAlert, type AdminRole, type Permission } from '@/data';
import { PageLoading, personName, propertyLabel, useFmt, useStaff } from '@/admin/features/shared';
import { AumChart } from '@/admin/features/overview/AumChart';
import { useActivityFeed, type FeedItem } from '@/admin/features/overview/useActivityFeed';

type QueueKey = 'registrations' | 'kyc' | 'payments' | 'sellbacks' | 'inventory' | 'rules';

interface QueueDef {
  key: QueueKey;
  href: string;
  icon: React.ReactNode;
  permission: Permission;
  count: number;
  hint?: string;
  tone: 'brand' | 'warn' | 'danger' | 'neutral';
}

const ROLE_ORDER: Record<AdminRole, QueueKey[]> = {
  super_admin: ['payments', 'kyc', 'registrations', 'sellbacks', 'inventory', 'rules'],
  compliance: ['kyc', 'registrations', 'payments', 'sellbacks', 'inventory', 'rules'],
  finance: ['payments', 'sellbacks', 'inventory', 'rules', 'kyc', 'registrations'],
  property_manager: ['inventory', 'payments', 'kyc', 'registrations', 'sellbacks', 'rules'],
  community_moderator: ['registrations', 'kyc', 'payments', 'sellbacks', 'inventory', 'rules'],
  support: ['registrations', 'kyc', 'payments', 'sellbacks', 'inventory', 'rules'],
};

const SEVERITY_TONE: Record<AdminAlert['severity'], 'info' | 'warn' | 'danger'> = { info: 'info', warning: 'warn', critical: 'danger' };

export default function OverviewPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const kpis = useAdminKpis();
  const { staff, role, can } = useStaff();
  const feed = useActivityFeed(s);
  const navigate = useNavigate();

  const queues = useMemo<QueueDef[]>(() => {
    const sla = Object.values(s.payments).filter((p) => p.status === 'awaiting_verification' && Date.now() - new Date(p.submittedAt).getTime() > 24 * 3_600_000).length;
    const frozen = Object.values(s.properties).filter((p) => p.tradingFrozen).length;
    const defs: Record<QueueKey, QueueDef> = {
      payments: { key: 'payments', href: '/admin/payments', icon: <BadgeCheck />, permission: 'payments.verify', count: kpis.pendingPayments, hint: sla ? t('adminA.overview.slaBreaches', { count: fmt.num(sla) }) : fmt.money(kpis.pendingPaymentsAmount, { short: true }), tone: sla ? 'danger' : 'brand' },
      kyc: { key: 'kyc', href: '/admin/kyc', icon: <UserCheck />, permission: 'kyc.review', count: kpis.pendingKyc, hint: t('adminA.overview.kycHint'), tone: kpis.pendingKyc > 40 ? 'warn' : 'brand' },
      registrations: { key: 'registrations', href: '/admin/registrations', icon: <UserPlus />, permission: 'registrations.review', count: kpis.pendingRegistrations, hint: t('adminA.overview.regHint'), tone: 'brand' },
      sellbacks: { key: 'sellbacks', href: '/admin/trades', icon: <Activity />, permission: 'trades.approve', count: kpis.pendingSellBacks, hint: t('adminA.overview.sellbackHint'), tone: 'brand' },
      inventory: { key: 'inventory', href: '/admin/inventory', icon: <Boxes />, permission: 'inventory.manage', count: frozen, hint: t('adminA.overview.inventoryHint', { pct: fmt.pct(kpis.sharesAvailablePct, 1) }), tone: frozen ? 'warn' : 'neutral' },
      rules: { key: 'rules', href: '/admin/rules', icon: <Scale />, permission: 'rules.publish', count: s.shareRules.length, hint: t('adminA.overview.rulesHint', { version: fmt.num(s.shareRules[s.shareRules.length - 1]?.version ?? 1) }), tone: 'neutral' },
    };
    const order = ROLE_ORDER[role ?? 'super_admin'];
    return order.map((k) => defs[k]).filter((d) => can(d.permission));
  }, [s, kpis, role, can, t, fmt]);

  if (!ready) return <PageLoading />;

  const greeting = staff ? t('adminA.overview.welcome', { name: lang === 'bn' && staff.nameBn ? staff.nameBn : staff.name.split(' ')[0] }) : t('admin.overview');

  const quickActions = ([
    { key: 'verify', href: '/admin/payments', label: t('adminA.overview.qaVerify'), icon: <BadgeCheck />, permission: 'payments.verify' },
    { key: 'kyc', href: '/admin/kyc', label: t('adminA.overview.qaKyc'), icon: <UserCheck />, permission: 'kyc.review' },
    { key: 'reg', href: '/admin/registrations', label: t('adminA.overview.qaRegistrations'), icon: <UserPlus />, permission: 'registrations.review' },
    { key: 'price', href: '/admin/pricing', label: t('adminA.overview.qaPricing'), icon: <Coins />, permission: 'pricing.manage' },
    { key: 'trades', href: '/admin/trades', label: t('adminA.overview.qaTrades'), icon: <Activity />, permission: 'trades.approve' },
    { key: 'rules', href: '/admin/rules', label: t('adminA.overview.qaRules'), icon: <Scale />, permission: 'rules.publish' },
  ] as { key: string; href: string; label: string; icon: React.ReactNode; permission: Permission }[]).filter((a) => can(a.permission));

  return (
    <>
      <PageHeader
        title={greeting}
        subtitle={t('adminA.overview.subtitle', { date: fmt.date(new Date().toISOString(), 'long') })}
        meta={role ? <Badge tone="accent" size="sm">{t(`admin.roles.${role}`)}</Badge> : undefined}
        actions={
          quickActions.length ? (
            <div className="flex flex-wrap gap-2">
              {quickActions.slice(0, 3).map((a) => (
                <Link key={a.key} to={a.href}>
                  <Button size="sm" variant="secondary" icon={a.icon}>
                    {a.label}
                  </Button>
                </Link>
              ))}
            </div>
          ) : undefined
        }
      />

      {/* KPI tiles */}
      <section aria-label={t('adminA.overview.kpis')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label={t('adminA.overview.aum')} value={fmt.money(kpis.aum, { short: true })} delta={kpis.aumChangeWeekPct} deltaLabel={t('adminA.overview.vsLastWeek')} icon={<Landmark />} tone="brand" />
        <KpiTile label={t('adminA.overview.investors')} value={fmt.num(kpis.investors)} hint={t('adminA.overview.investorsHint', { approved: fmt.num(kpis.approvedInvestors), nrb: fmt.num(kpis.nrbInvestors) })} icon={<Users />} />
        <KpiTile label={t('adminA.overview.pendingKyc')} value={fmt.num(kpis.pendingKyc)} hint={t('adminA.overview.pendingRegs', { count: fmt.num(kpis.pendingRegistrations) })} icon={<UserCheck />} onClick={can('kyc.review') ? () => navigate('/admin/kyc') : undefined} />
        <KpiTile label={t('adminA.overview.pendingPayments')} value={fmt.num(kpis.pendingPayments)} hint={fmt.money(kpis.pendingPaymentsAmount, { short: true })} icon={<BadgeCheck />} onClick={can('payments.verify') ? () => navigate('/admin/payments') : undefined} />
        <KpiTile label={t('adminA.overview.todayBuys')} value={fmt.money(kpis.todayBuys.amount, { short: true })} hint={t('adminA.overview.ordersShares', { orders: fmt.num(kpis.todayBuys.count), shares: fmt.num(kpis.todayBuys.shares) })} icon={<TrendingUp />} />
        <KpiTile label={t('adminA.overview.todaySells')} value={fmt.money(kpis.todaySells.amount, { short: true })} hint={t('adminA.overview.ordersShares', { orders: fmt.num(kpis.todaySells.count), shares: fmt.num(kpis.todaySells.shares) })} icon={<TrendingDown />} />
        <KpiTile label={t('adminA.overview.pendingSellBacks')} value={fmt.num(kpis.pendingSellBacks)} hint={t('adminA.overview.sellbackHint')} icon={<Activity />} />
        <KpiTile label={t('adminA.overview.sharesAvailable')} value={fmt.pct(kpis.sharesAvailablePct, 1)} hint={t('adminA.overview.ofIssued')} icon={<Wallet />} />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Queue summary cards: role-ordered */}
          <section aria-label={t('adminA.overview.queues')}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-3">{t('adminA.overview.queues')}</h2>
            {queues.length === 0 ? (
              <EmptyState size="sm" title={t('adminA.overview.noQueues')} description={t('adminA.overview.noQueuesHint')} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {queues.map((q) => (
                  <Link key={q.key} to={q.href} className="group hover:no-underline">
                    <Card padding="md" interactive className="flex h-full items-start gap-3">
                      <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-md [&>svg]:size-4', q.tone === 'danger' ? 'bg-danger-soft text-danger' : q.tone === 'warn' ? 'bg-warn-soft text-warn' : q.tone === 'brand' ? 'bg-brand-soft text-brand' : 'bg-surface-3 text-text-2')} aria-hidden>
                        {q.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium uppercase tracking-wide text-text-3">{t(`adminA.overview.queue.${q.key}`)}</span>
                        <span className="block font-display text-2xl font-semibold tabular text-text">{fmt.num(q.count)}</span>
                        {q.hint && <span className="block truncate text-xs text-text-2">{q.hint}</span>}
                      </span>
                      <ArrowRight className="mt-1 size-4 shrink-0 text-text-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <AumChart s={s} />

          {/* Quick actions */}
          {quickActions.length > 0 && (
            <section aria-label={t('adminA.overview.quickActions')}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-3">{t('adminA.overview.quickActions')}</h2>
              <div className="flex flex-wrap gap-2">
                {quickActions.map((a) => (
                  <Link key={a.key} to={a.href}>
                    <Button size="sm" variant="secondary" icon={a.icon}>
                      {a.label}
                    </Button>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {/* Alerts */}
          <Card padding="md">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
                <AlertTriangle className="size-4 text-warn" aria-hidden />
                {t('adminA.overview.alerts')}
              </h3>
              <Badge tone={kpis.alerts.some((a) => a.severity === 'critical') ? 'danger' : 'neutral'} size="sm" className="tabular">
                {fmt.num(kpis.alerts.length)}
              </Badge>
            </div>
            {kpis.alerts.length === 0 ? (
              <EmptyState size="sm" title={t('adminA.overview.noAlerts')} description={t('adminA.overview.noAlertsHint')} />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {kpis.alerts.map((a, i) => (
                  <li key={`${a.kind}-${i}`}>
                    <Link to={a.href ?? '#'} className="flex items-start gap-2 py-2 text-sm hover:no-underline">
                      <Badge tone={SEVERITY_TONE[a.severity]} size="sm" dot className="mt-0.5 shrink-0">
                        {t(`adminA.overview.severity.${a.severity}`)}
                      </Badge>
                      <span className="min-w-0 flex-1 text-text">{a.text}</span>
                      <ArrowRight className="mt-1 size-3.5 shrink-0 text-text-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Live activity */}
          <Card padding="md">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
                <Activity className="size-4 text-brand" aria-hidden />
                {t('adminA.overview.activity')}
              </h3>
              <Badge tone="success" size="sm" dot pulse>
                {t('common.live')}
              </Badge>
            </div>
            {feed.length === 0 ? (
              <EmptyState size="sm" title={t('common.noResults')} description={t('common.noResultsHint')} />
            ) : (
              <ul className="flex max-h-[480px] flex-col divide-y divide-line overflow-y-auto scroll-thin">
                {feed.map((it) => (
                  <FeedRow key={it.id} item={it} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function FeedRow({ item }: { item: FeedItem }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const prop = item.propertyId ? s.properties[item.propertyId] : undefined;
  const icon = item.kind === 'trade_buy' ? <ShoppingCart className="text-success" /> : item.kind === 'trade_sell' ? <TrendingDown className="text-warn" /> : item.kind === 'kyc' ? <UserCheck className="text-info" /> : <BadgeCheck className="text-brand" />;
  let text: string;
  switch (item.kind) {
    case 'trade_buy':
      text = t('adminA.overview.feedBuy', { who: item.display ?? '', shares: fmt.num(item.shares ?? 0), property: propertyLabel(prop, lang), amount: fmt.money(item.amount ?? 0, { short: true }) });
      break;
    case 'trade_sell':
      text = t('adminA.overview.feedSell', { who: item.display ?? '', shares: fmt.num(item.shares ?? 0), property: propertyLabel(prop, lang), amount: fmt.money(item.amount ?? 0, { short: true }) });
      break;
    case 'kyc':
      text = t('adminA.overview.feedKyc', { who: personName(s, item.userId, lang) });
      break;
    default:
      text = t('adminA.overview.feedPayment', { who: personName(s, item.userId, lang), amount: fmt.money(item.amount ?? 0) });
  }
  return (
    <li>
      <Link to={item.href} className="flex items-start gap-2.5 py-2 text-sm hover:no-underline">
        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 [&>svg]:size-3.5" aria-hidden>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-text">{text}</span>
          <span className="block text-xs text-text-3" title={fmt.dateTime(item.at)}>
            {fmt.relative(item.at)}
          </span>
        </span>
      </Link>
    </li>
  );
}
