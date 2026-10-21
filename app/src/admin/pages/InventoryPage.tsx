import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Lock } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, KpiTile, ProgressBar, Table, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, selectProperties, usePlatform, useReady, type Property } from '@/data';
import { PageLoading, RoleGate, StatusChip, propertyLabel, useFmt, useStaff } from '@/admin/features/shared';
import { SharesModal } from '@/admin/features/pricing/modals';

interface InvRow {
  property: Property;
  issued: number;
  available: number;
  held: number;
  reserved: number;
  holders: number;
  soldPct: number;
  effectiveCap: number;
  top: { shares: number; pct: number }[];
  top5Pct: number;
}

export default function InventoryPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { can } = useStaff();
  const [modal, setModal] = useState<{ property: Property; mode: 'issue' | 'retire' } | null>(null);

  const rows = useMemo<InvRow[]>(() => {
    const rules = currentShareRules(s);
    const byProp = new Map<string, Map<string, number>>();
    for (const l of Object.values(s.lots)) {
      if (l.status === 'sold') continue;
      let m = byProp.get(l.propertyId);
      if (!m) {
        m = new Map();
        byProp.set(l.propertyId, m);
      }
      m.set(l.userId, (m.get(l.userId) ?? 0) + l.shares);
    }
    const reserved = new Map<string, number>();
    for (const o of Object.values(s.orders)) {
      if (o.side !== 'buy' || (o.status !== 'pending_payment' && o.status !== 'verifying')) continue;
      for (const line of o.lines) reserved.set(line.propertyId, (reserved.get(line.propertyId) ?? 0) + line.shares);
    }
    return selectProperties(s).map((p) => {
      const holders = byProp.get(p.id) ?? new Map<string, number>();
      const held = p.totalShares - p.sharesAvailable;
      const sorted = Array.from(holders.values()).sort((a, b) => b - a);
      const top = sorted.slice(0, 5).map((shares) => ({ shares, pct: p.totalShares ? (shares / p.totalShares) * 100 : 0 }));
      const top5 = top.reduce((a, x) => a + x.shares, 0);
      const capByPct = Math.floor((p.totalShares * rules.maxSharesPerInvestorPct) / 100);
      return {
        property: p,
        issued: p.totalShares,
        available: p.sharesAvailable,
        held,
        reserved: reserved.get(p.id) ?? 0,
        holders: holders.size,
        soldPct: p.totalShares ? (held / p.totalShares) * 100 : 0,
        effectiveCap: Math.min(p.maxSharesPerInvestor, capByPct),
        top,
        top5Pct: p.totalShares ? (top5 / p.totalShares) * 100 : 0,
      };
    });
  }, [s]);

  if (!ready) return <PageLoading />;

  const totals = rows.reduce((a, r) => ({ issued: a.issued + r.issued, available: a.available + r.available, held: a.held + r.held, reserved: a.reserved + r.reserved, holders: a.holders + r.holders }), { issued: 0, available: 0, held: 0, reserved: 0, holders: 0 });
  const canInv = can('inventory.manage');
  const rules = currentShareRules(s);

  const columns: Column<InvRow>[] = [
    {
      key: 'property',
      header: t('adminA.shared.property'),
      sortable: true,
      sortValue: (r) => r.property.name,
      cell: (r) => (
        <span className="flex items-center gap-2">
          <span className="min-w-0">
            <span className="block truncate font-medium text-text">{propertyLabel(r.property, lang)}</span>
            <span className="flex items-center gap-1.5 text-xs"><StatusChip status={r.property.status} size="sm" />{r.property.tradingFrozen && <Lock className="size-3.5 text-danger" aria-label={t('status.frozen')} />}</span>
          </span>
        </span>
      ),
    },
    { key: 'issued', header: t('adminA.inventory.issued'), align: 'right', numeric: true, sortable: true, sortValue: (r) => r.issued, cell: (r) => <span className="tabular">{fmt.num(r.issued)}</span> },
    { key: 'available', header: t('adminA.inventory.available'), align: 'right', numeric: true, sortable: true, sortValue: (r) => r.available, cell: (r) => <span className="tabular">{fmt.num(r.available)}</span> },
    { key: 'held', header: t('adminA.inventory.held'), align: 'right', numeric: true, sortable: true, sortValue: (r) => r.held, cell: (r) => <span className="tabular font-medium text-text">{fmt.num(r.held)}</span> },
    { key: 'reserved', header: t('adminA.inventory.reserved'), align: 'right', numeric: true, hideBelow: 'md', sortable: true, sortValue: (r) => r.reserved, cell: (r) => <span className="tabular text-text-2">{fmt.num(r.reserved)}</span> },
    { key: 'sold', header: t('adminA.inventory.soldPct'), hideBelow: 'sm', width: 140, sortable: true, sortValue: (r) => r.soldPct, cell: (r) => <ProgressBar value={r.soldPct} size="sm" showValue tone={r.soldPct > 90 ? 'warn' : 'brand'} /> },
    { key: 'holders', header: t('adminA.inventory.holders'), align: 'right', numeric: true, hideBelow: 'md', sortable: true, sortValue: (r) => r.holders, cell: (r) => <span className="tabular">{fmt.num(r.holders)}</span> },
    { key: 'cap', header: t('adminA.inventory.caps'), hideBelow: 'lg', cell: (r) => <span className="text-xs text-text-2">{t('adminA.inventory.capCell', { cap: fmt.num(r.effectiveCap), min: fmt.num(r.property.minShares) })}</span> },
    { key: 'top5', header: t('adminA.inventory.top5'), align: 'right', hideBelow: 'lg', sortable: true, sortValue: (r) => r.top5Pct, cell: (r) => <Badge tone={r.top5Pct > 25 ? 'warn' : 'neutral'} size="sm" className="tabular">{fmt.pct(r.top5Pct, 1)}</Badge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (r) => (
        <span className="flex justify-end gap-1">
          <Button size="xs" variant="secondary" disabled={!canInv} onClick={() => setModal({ property: r.property, mode: 'issue' })}>{t('adminA.inventory.issue')}</Button>
          <Button size="xs" variant="ghost" disabled={!canInv} onClick={() => setModal({ property: r.property, mode: 'retire' })}>{t('adminA.inventory.retire')}</Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t('admin.inventory')} subtitle={t('adminA.inventory.subtitle', { pct: fmt.pct(rules.maxSharesPerInvestorPct, 0) })} actions={<Link to="/admin/pricing"><Button size="sm" variant="secondary" icon={<Coins />}>{t('admin.pricing')}</Button></Link>} />
      <RoleGate permission="inventory.manage" className="mb-4">{null}</RoleGate>

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile size="sm" label={t('adminA.inventory.issued')} value={fmt.num(totals.issued)} hint={t('adminA.inventory.acrossProperties', { count: fmt.num(rows.length) })} />
        <KpiTile size="sm" label={t('adminA.inventory.held')} value={fmt.num(totals.held)} hint={fmt.pct(totals.issued ? (totals.held / totals.issued) * 100 : 0, 1)} />
        <KpiTile size="sm" label={t('adminA.inventory.available')} value={fmt.num(totals.available)} hint={t('adminA.inventory.reservedHint', { count: fmt.num(totals.reserved) })} />
        <KpiTile size="sm" label={t('adminA.inventory.holderPositions')} value={fmt.num(totals.holders)} hint={t('adminA.inventory.holderPositionsHint')} />
      </section>

      <Table<InvRow> columns={columns} rows={rows} rowKey={(r) => r.property.id} dense caption={t('admin.inventory')} footer={<span className="text-xs text-text-3">{t('adminA.inventory.footer', { issued: fmt.num(totals.issued), held: fmt.num(totals.held), available: fmt.num(totals.available) })}</span>} />

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-3">{t('adminA.inventory.concentration')}</h2>
        <p className="mb-3 text-xs text-text-3">{t('adminA.inventory.concentrationHint')}</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <Card key={r.property.id} padding="md">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium text-text">{propertyLabel(r.property, lang)}</p>
                <Badge tone={r.top5Pct > 25 ? 'warn' : 'neutral'} size="sm" className="tabular">{t('adminA.inventory.top5Short', { pct: fmt.pct(r.top5Pct, 1) })}</Badge>
              </div>
              {r.top.length === 0 ? (
                <p className="text-xs text-text-3">{t('adminA.inventory.noHolders')}</p>
              ) : (
                <ol className="flex flex-col gap-1.5">
                  {r.top.map((h, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs">
                      <span className="w-5 text-text-3">#{fmt.num(i + 1)}</span>
                      <ProgressBar value={Math.min(100, (h.shares / Math.max(1, r.effectiveCap)) * 100)} size="sm" tone={h.shares >= r.effectiveCap ? 'warn' : 'brand'} className="flex-1" />
                      <span className="w-24 text-right tabular text-text">{fmt.num(h.shares)} · {fmt.pct(h.pct, 1)}</span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-2 text-2xs text-text-3">{t('adminA.inventory.capNote', { cap: fmt.num(r.effectiveCap) })}</p>
            </Card>
          ))}
        </div>
      </section>

      {modal && <SharesModal property={modal.property} mode={modal.mode} open onClose={() => setModal(null)} />}
    </>
  );
}
