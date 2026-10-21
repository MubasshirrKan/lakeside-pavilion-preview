import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Countdown, EmptyState, KpiTile, ProgressBar, StatGrid, Table, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { usePortfolio, useReady, type LotView } from '@/data';
import { LotStateBadge, PageLoading, RiskNote } from '@/portal/features/shared';
import { RulesDrawer } from '@/portal/features/holdings/RulesDrawer';
import { propertyName, useFmt, usePortalUser } from '@/portal/lib/dataAdapterB';

export default function HoldingsPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const { userId } = usePortalUser();
  const portfolio = usePortfolio(userId);
  const [rulesOpen, setRulesOpen] = useState(false);

  if (!ready || !portfolio) return <PageLoading />;

  const columns: Column<LotView>[] = [
    { key: 'shares', header: t('trading.shares'), align: 'right', numeric: true, cell: (v) => fmt.num(v.lot.shares) },
    { key: 'unitPrice', header: t('trading.unitPrice'), align: 'right', numeric: true, cell: (v) => fmt.money(v.lot.unitPrice), hideBelow: 'md' },
    { key: 'value', header: t('portalB.holdings.buyBackValue'), align: 'right', numeric: true, sortable: true, sortValue: (v) => v.value, cell: (v) => fmt.money(v.value) },
    {
      key: 'appreciation',
      header: (
        <span>
          {t('portalB.holdings.appreciation')} <span className="font-normal normal-case text-text-3">({t('portalB.holdings.projectionTag')})</span>
        </span>
      ),
      align: 'right',
      numeric: true,
      sortable: true,
      sortValue: (v) => v.appreciation,
      cell: (v) => (
        <span className={v.appreciation >= 0 ? 'text-up' : 'text-down'}>
          {fmt.money(v.appreciation, { signed: true })}
          <span className="block text-2xs">{fmt.pct(v.appreciationPct, 1, true)}</span>
        </span>
      ),
    },
    { key: 'purchasedAt', header: t('portalB.holdings.purchased'), sortable: true, sortValue: (v) => v.lot.purchasedAt, cell: (v) => <span className="whitespace-nowrap">{fmt.date(v.lot.purchasedAt)}</span>, hideBelow: 'lg' },
    {
      key: 'maturesAt',
      header: t('trading.maturity'),
      sortable: true,
      sortValue: (v) => v.info.maturesAt,
      cell: (v) => (
        <div className="whitespace-nowrap">
          <p>{fmt.date(v.info.maturesAt)}</p>
          {v.info.daysToMaturity > 0 ? <Countdown to={v.info.maturesAt} units="days" size="sm" /> : <span className="text-xs text-success">{t('trading.matured')}</span>}
        </div>
      ),
    },
    {
      key: 'state',
      header: t('trading.lockIn'),
      cell: (v) =>
        v.lot.status === 'pending_sale' ? (
          <Badge tone="warn" size="sm">{t('status.pending_sale')}</Badge>
        ) : (
          <div className="flex flex-col items-start gap-1">
            <LotStateBadge state={v.state} penaltyPct={v.penaltyPct} size="sm" />
            {v.state === 'locked' && <span className="text-2xs text-text-3">{t('portalB.holdings.unlocksIn', { days: v.info.daysToUnlock })}</span>}
          </div>
        ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      cell: (v) =>
        v.lot.status === 'active' ? (
          <Link to={`/trade?property=${v.property.id}&lot=${v.lot.id}&side=sell`}>
            <Button size="xs" variant={v.state === 'free' ? 'primary' : 'secondary'}>{t('trading.sellBack')}</Button>
          </Link>
        ) : null,
    },
  ];

  const change = portfolio.change.day;

  return (
    <>
      <PageHeader
        title={t('nav.holdings')}
        subtitle={t('portalB.holdings.subtitle')}
        compact
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<BookOpen />} onClick={() => setRulesOpen(true)}>
              {t('portalB.holdings.rulesButton')}
            </Button>
            <Link to="/trade">
              <Button size="sm" iconRight={<ArrowRight />}>{t('nav.trade')}</Button>
            </Link>
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t('trading.portfolioValue')} value={fmt.money(portfolio.value)} delta={change.pct} deltaLabel={t('portalB.holdings.vsYesterday')} icon={<Wallet />} />
        <KpiTile label={t('trading.invested')} value={fmt.money(portfolio.invested)} hint={t('portalB.holdings.lotsCount', { n: portfolio.lots.length })} />
        <KpiTile label={t('trading.appreciation')} value={fmt.money(portfolio.unrealised, { signed: true })} delta={portfolio.unrealisedPct} deltaLabel={t('portalB.holdings.projectionTag')} />
        <KpiTile
          label={t('portalB.holdings.nextMaturity')}
          value={portfolio.nextMaturity ? <Countdown to={portfolio.nextMaturity.maturesAt} units="days" size="lg" /> : '—'}
          hint={portfolio.nextMaturity ? `${propertyName(portfolio.nextMaturity.property, lang)} · ${fmt.date(portfolio.nextMaturity.maturesAt)}` : t('portalB.holdings.noUpcoming')}
          icon={<CalendarClock />}
        />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="danger" size="sm">{t('portalB.lot.locked')}: {fmt.num(portfolio.counts.locked)}</Badge>
        <Badge tone="warn" size="sm">{t('portalB.holdings.penaltyBand')}: {fmt.num(portfolio.counts.penalty)}</Badge>
        <Badge tone="success" size="sm">{t('portalB.lot.free')}: {fmt.num(portfolio.counts.free)}</Badge>
        {portfolio.counts.pendingSale > 0 && <Badge tone="info" size="sm">{t('status.pending_sale')}: {fmt.num(portfolio.counts.pendingSale)}</Badge>}
        {portfolio.realised !== 0 && <span className="text-text-3">{t('portalB.holdings.realised')}: <span className={portfolio.realised >= 0 ? 'text-up' : 'text-down'}>{fmt.money(portfolio.realised, { signed: true })}</span></span>}
      </div>
      <RiskNote className="mb-4" />

      {portfolio.byProperty.length === 0 ? (
        <EmptyState icon={<Wallet />} title={t('portalB.holdings.empty')} description={t('portalB.holdings.emptyHint')} action={<Link to="/market"><Button>{t('nav.market')}</Button></Link>} />
      ) : (
        <div className="flex flex-col gap-4">
          {portfolio.byProperty.map((b) => (
            <Card key={b.propertyId} padding="none">
              <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link to={`/market/${b.property.slug}`} className="font-display text-base font-semibold text-text hover:underline">
                    {propertyName(b.property, lang)}
                  </Link>
                  <div className="mt-1 flex items-center gap-2 text-xs text-text-3">
                    <ProgressBar value={b.weightPct} size="sm" className="w-24" />
                    <span className="tabular">{t('portalB.holdings.weight', { pct: fmt.pct(b.weightPct, 1) })}</span>
                    {b.property.tradingFrozen && <Badge tone="danger" size="sm">{t('status.frozen')}</Badge>}
                  </div>
                </div>
                <StatGrid
                  variant="inline"
                  size="sm"
                  className="sm:w-auto"
                  items={[
                    { label: t('trading.shares'), value: fmt.num(b.shares) },
                    { label: t('trading.invested'), value: fmt.money(b.invested, { short: true }) },
                    { label: t('portalB.holdings.buyBackValue'), value: fmt.money(b.value, { short: true }) },
                    { label: t('portalB.holdings.appreciation'), value: fmt.pct(b.appreciationPct, 1, true), tone: b.appreciation >= 0 ? 'up' : 'down' },
                  ]}
                />
              </div>
              <Table columns={columns} rows={b.lots} rowKey={(v) => v.lot.id} dense className="rounded-none border-0" caption={propertyName(b.property, lang)} />
            </Card>
          ))}
        </div>
      )}
      <RulesDrawer open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  );
}
