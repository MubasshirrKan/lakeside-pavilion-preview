import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, Coins, Landmark, Lock, Unlock } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { AreaChart, Badge, Button, Card, KpiTile, Select, Sparkline, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { pricing, selectPriceChange, selectPriceSeries, selectProperties, usePlatform, useReady, type Property } from '@/data';
import { AuditTrail, InfoBanner, NoteModal, PageLoading, RoleGate, StatusChip, personName, propertyLabel, useAudit, useFmt, useMediaQuery, useRunAction, useStaff } from '@/admin/features/shared';
import { PriceModal, SharesModal, ValuationModal } from '@/admin/features/pricing/modals';
import { PaymentConfirmationsPanel } from '@/admin/features/pricing/PaymentConfirmations';

type Range = '30' | '90' | 'all';

export default function PricingPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const properties = useMemo(() => selectProperties(s), [s.properties]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('90');
  const [modal, setModal] = useState<'price' | 'valuation' | 'freeze' | 'issue' | 'retire' | null>(null);
  const [busy, setBusy] = useState(false);
  const wide = useMediaQuery('(min-width: 1024px)');

  const property: Property | undefined = (selectedId ? s.properties[selectedId] : undefined) ?? properties[0];
  const series = useMemo(() => (property ? selectPriceSeries(s, property.id, range === 'all' ? undefined : Number(range)) : []), [s, property, range]);
  const chartData = useMemo(() => series.map((p) => ({ date: p.date.slice(0, 10), sell: p.sell, buyBack: p.buyBack })), [series]);
  const history = useAudit({ targetType: 'property', targetId: property?.id, actionPrefix: ['pricing.set', 'pricing.valuation'], limit: 30 });

  if (!ready) return <PageLoading />;
  if (!property) return <PageHeader title={t('admin.pricing')} />;

  const canPrice = can('pricing.manage');
  const canInv = can('inventory.manage');
  const change = { day: selectPriceChange(s, property.id, 'day'), week: selectPriceChange(s, property.id, 'week'), month: selectPriceChange(s, property.id, 'month') };
  const held = property.totalShares - property.sharesAvailable;
  const spreadPct = property.sharePrice ? ((property.sharePrice - property.buyBackPrice) / property.sharePrice) * 100 : 0;
  const impliedPerShare = property.totalShares ? property.valuation / property.totalShares : 0;

  const toggleFreeze = (note: string) => {
    if (!staffId) return;
    setBusy(true);
    run(pricing.setTradingFrozen(staffId, property.id, !property.tradingFrozen, note || undefined), { title: property.tradingFrozen ? t('adminA.pricing.unfrozenToast', { name: property.name }) : t('adminA.pricing.frozenToast', { name: property.name }) });
    setBusy(false);
    setModal(null);
  };

  return (
    <>
      <PageHeader
        title={t('admin.pricing')}
        subtitle={t('adminA.pricing.subtitle')}
        actions={
          <Link to="/admin/inventory">
            <Button size="sm" variant="secondary" icon={<Boxes />}>{t('admin.inventory')}</Button>
          </Link>
        }
      />
      <RoleGate permission="pricing.manage" className="mb-4">{null}</RoleGate>

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Property list */}
        <aside className="lg:sticky lg:top-[calc(var(--topbar-h)+1rem)] lg:self-start">
          <div className="lg:hidden">
            <Select label={t('adminA.shared.property')} value={property.id} onChange={(v) => setSelectedId(v)} options={properties.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />
          </div>
          {wide && (
          <ul className="flex flex-col gap-1" aria-label={t('adminA.shared.property')}>
            {properties.map((p) => {
              const spark = (s.priceHistory[p.id] ?? []).slice(-30).map((x) => x.sell);
              const active = p.id === property.id;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => setSelectedId(p.id)} className={cn('flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:shadow-focus', active ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface hover:bg-surface-2')}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-text">{propertyLabel(p, lang)}</span>
                        {p.tradingFrozen && <Lock className="size-3.5 shrink-0 text-danger" aria-label={t('status.frozen')} />}
                      </span>
                      <span className="block text-xs tabular text-text-2">{fmt.money(p.sharePrice)}</span>
                    </span>
                    <span className="w-16 shrink-0"><Sparkline data={spark} height={24} /></span>
                  </button>
                </li>
              );
            })}
          </ul>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-semibold text-text">{propertyLabel(property, lang)}</h2>
            <StatusChip status={property.status} size="sm" />
            {property.tradingFrozen && <Badge tone="danger" size="sm" icon={<Lock />}>{t('status.frozen')}</Badge>}
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="primary" icon={<Coins />} disabled={!canPrice} onClick={() => setModal('price')}>{t('adminA.pricing.setPrices')}</Button>
              <Button size="sm" variant="secondary" icon={<Landmark />} disabled={!canPrice} onClick={() => setModal('valuation')}>{t('adminA.pricing.setValuation')}</Button>
              <Button size="sm" variant={property.tradingFrozen ? 'secondary' : 'danger'} icon={property.tradingFrozen ? <Unlock /> : <Lock />} disabled={!canPrice} onClick={() => setModal('freeze')}>{property.tradingFrozen ? t('adminA.pricing.unfreeze') : t('adminA.pricing.freeze')}</Button>
            </div>
          </div>

          {property.tradingFrozen && <InfoBanner tone="danger" title={t('adminA.pricing.frozenBanner')}>{t('adminA.pricing.frozenBannerHint')}</InfoBanner>}

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile size="sm" label={t('adminA.pricing.sellPrice')} value={fmt.money(property.sharePrice)} delta={change.day.pct} deltaLabel={t('adminA.pricing.vsYesterday')} />
            <KpiTile size="sm" label={t('adminA.pricing.buyBackPrice')} value={fmt.money(property.buyBackPrice)} hint={t('adminA.pricing.spread', { pct: fmt.pct(spreadPct, 1) })} />
            <KpiTile size="sm" label={t('adminA.pricing.valuation')} value={fmt.money(property.valuation, { short: true })} hint={`${fmt.date(property.valuationDate)} · ${t('adminA.pricing.perShare')} ${fmt.money(Math.round(impliedPerShare))}`} />
            <KpiTile size="sm" label={t('adminA.inventory.availability')} value={`${fmt.num(property.sharesAvailable)} / ${fmt.num(property.totalShares)}`} hint={t('adminA.inventory.heldSummary', { held: fmt.num(held), pct: fmt.pct(property.totalShares ? (held / property.totalShares) * 100 : 0, 1) })} />
          </section>

          <Card padding="md">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text">{t('adminA.pricing.priceChart')}</h3>
                <p className="text-xs text-text-3">
                  {t('adminA.pricing.change7d')}: <span className={change.week.pct >= 0 ? 'text-success' : 'text-danger'}>{fmt.pct(change.week.pct, 1, true)}</span> · {t('adminA.pricing.change30d')}: <span className={change.month.pct >= 0 ? 'text-success' : 'text-danger'}>{fmt.pct(change.month.pct, 1, true)}</span>
                </p>
              </div>
              <Tabs<Range> size="sm" variant="segmented" value={range} onChange={setRange} items={[{ value: '30', label: t('adminA.pricing.r30') }, { value: '90', label: t('adminA.pricing.r90') }, { value: 'all', label: t('common.all') }]} />
            </div>
            <AreaChart data={chartData} xKey="date" series={[{ key: 'sell', label: t('adminA.pricing.sellPrice') }, { key: 'buyBack', label: t('adminA.pricing.buyBackPrice'), dashed: true }]} height={260} showLegend xFormatter={(v) => fmt.date(String(v), 'short')} yFormatter={(v) => fmt.money(v, { short: true })} tooltipFormatter={(v) => fmt.money(v)} yDomain={['dataMin', 'auto']} aria-label={t('adminA.pricing.priceChart')} />
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card padding="md">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-text">{t('adminA.inventory.title')}</h3>
                <div className="flex gap-2">
                  <Button size="xs" variant="secondary" disabled={!canInv} onClick={() => setModal('issue')}>{t('adminA.inventory.issue')}</Button>
                  <Button size="xs" variant="ghost" disabled={!canInv} onClick={() => setModal('retire')}>{t('adminA.inventory.retire')}</Button>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.issued')}</dt><dd className="font-semibold tabular text-text">{fmt.num(property.totalShares)}</dd></div>
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.available')}</dt><dd className="font-semibold tabular text-text">{fmt.num(property.sharesAvailable)}</dd></div>
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.held')}</dt><dd className="font-semibold tabular text-text">{fmt.num(held)}</dd></div>
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.minOrder')}</dt><dd className="tabular text-text">{fmt.num(property.minShares)}</dd></div>
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.capPerInvestor')}</dt><dd className="tabular text-text">{fmt.num(property.maxSharesPerInvestor)}</dd></div>
                <div><dt className="text-xs text-text-3">{t('adminA.inventory.marketCap')}</dt><dd className="tabular text-text">{fmt.money(property.totalShares * property.sharePrice, { short: true })}</dd></div>
              </dl>
            </Card>

            <Card padding="md">
              <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.pricing.history')}</h3>
              {history.length === 0 ? (
                <p className="text-sm text-text-3">{t('adminA.pricing.noHistory')}</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {history.map((e) => {
                    const before = (e.before ?? {}) as { sell?: number; buyBack?: number; valuation?: number };
                    const after = (e.after ?? {}) as { sell?: number; buyBack?: number; valuation?: number };
                    const isVal = e.action === 'pricing.valuation';
                    return (
                      <li key={e.id} className="flex flex-col gap-0.5 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={isVal ? 'accent' : 'brand'} size="sm">{isVal ? t('adminA.pricing.valuation') : t('adminA.pricing.price')}</Badge>
                          <span className="tabular text-text">
                            {isVal ? `${before.valuation ? fmt.money(before.valuation, { short: true }) : '—'} → ${fmt.money(after.valuation ?? 0, { short: true })}` : `${before.sell ? fmt.money(before.sell) : '—'} → ${fmt.money(after.sell ?? 0)}`}
                          </span>
                          {!isVal && before.sell ? <span className={cn('text-xs tabular', (after.sell ?? 0) >= before.sell ? 'text-success' : 'text-danger')}>{fmt.pct((((after.sell ?? 0) - before.sell) / before.sell) * 100, 1, true)}</span> : null}
                          <span className="ml-auto text-xs text-text-3">{fmt.dateTime(e.at)}</span>
                        </div>
                        <span className="text-xs text-text-3">{personName(s, e.actorId, lang)}{e.note ? ` · ${e.note}` : ''}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <PaymentConfirmationsPanel property={property} />

          <AuditTrail targetType="property" targetId={property.id} initial={6} compact title={t('adminA.pricing.auditTitle')} />
        </div>
      </div>

      <PriceModal property={property} open={modal === 'price'} onClose={() => setModal(null)} />
      <ValuationModal property={property} open={modal === 'valuation'} onClose={() => setModal(null)} />
      <SharesModal property={property} mode="issue" open={modal === 'issue'} onClose={() => setModal(null)} />
      <SharesModal property={property} mode="retire" open={modal === 'retire'} onClose={() => setModal(null)} />
      <NoteModal
        open={modal === 'freeze'}
        onClose={() => setModal(null)}
        onConfirm={toggleFreeze}
        loading={busy}
        danger={!property.tradingFrozen}
        required={!property.tradingFrozen}
        title={property.tradingFrozen ? t('adminA.pricing.unfreezeTitle') : t('adminA.pricing.freezeTitle')}
        description={property.tradingFrozen ? t('adminA.pricing.unfreezeHint') : t('adminA.pricing.freezeHint')}
        label={t('adminA.shared.reason')}
        confirmLabel={property.tradingFrozen ? t('adminA.pricing.unfreeze') : t('adminA.pricing.freeze')}
      />
    </>
  );
}
