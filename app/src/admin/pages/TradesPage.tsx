import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, HeartHandshake, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, KpiTile, Tabs, Tooltip, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, isBuyBackWindowOpen, lotStateOn, nextBuyBackWindow, selectPendingSellBacks, trading, usePlatform, useReady, type AuditEntry, type Order, type Trade } from '@/data';
import { AgeBadge, AuditEntryRow, InfoBanner, NoteModal, PageLoading, QueueTable, RoleGate, StatusChip, personName, propertyLabel, useAudit, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { HardshipModal } from '@/admin/features/trades/HardshipModal';

type Tab = 'sellbacks' | 'buys' | 'tape' | 'overrides';

export default function TradesPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const [tab, setTab] = useState<Tab>('sellbacks');
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<{ kind: 'approve' | 'reject'; order: Order } | { kind: 'hardship'; lotId?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const rules = currentShareRules(s);
  const sellbacks = useMemo(() => selectPendingSellBacks(s), [s]);
  const dayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);
  const buys = useMemo(() => Object.values(s.orders).filter((o) => o.side === 'buy' && (o.status === 'verifying' || (o.status === 'confirmed' && new Date(o.updatedAt).getTime() >= dayStart))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [s.orders, dayStart]);
  const tape = useMemo(() => s.trades.filter((tr) => new Date(tr.at).getTime() >= dayStart), [s.trades, dayStart]);
  const overrides = useAudit({ actionPrefix: ['hardship.', 'sellback.approve.hardship'], limit: 100 });
  const windowOpen = isBuyBackWindowOpen(undefined, rules);
  const nextWindow = nextBuyBackWindow(undefined, rules);
  const canApprove = can('trades.approve');

  const filteredSell = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return sellbacks;
    return sellbacks.filter((o) => o.id.toLowerCase().includes(needle) || personName(s, o.userId, 'en').toLowerCase().includes(needle) || o.lines.some((l) => propertyLabel(s.properties[l.propertyId], 'en').toLowerCase().includes(needle)));
  }, [sellbacks, q, s]);

  if (!ready) return <PageLoading />;

  const approve = (order: Order, note: string) => {
    if (!staffId) return;
    setBusy(true);
    run(trading.approveSellBack(staffId, order.id, note || undefined), { title: t('adminA.trades.approvedToast', { amount: fmt.money(order.total) }), description: t('adminA.trades.investorNotified') });
    setBusy(false);
    setModal(null);
  };
  const reject = (order: Order, note: string) => {
    if (!staffId) return;
    setBusy(true);
    run(trading.rejectSellBack(staffId, order.id, note), { title: t('adminA.trades.rejectedToast'), description: t('adminA.trades.investorNotified') });
    setBusy(false);
    setModal(null);
  };

  const pendingValue = sellbacks.reduce((a, o) => a + o.total, 0);
  const hardshipCount = sellbacks.filter((o) => o.hardshipOverride).length;
  const buyVolume = tape.filter((x) => x.side === 'buy').reduce((a, x) => a + x.shares * x.unitPrice, 0);
  const sellVolume = tape.filter((x) => x.side === 'sell').reduce((a, x) => a + x.shares * x.unitPrice, 0);

  const sellColumns: Column<Order>[] = [
    {
      key: 'investor',
      header: t('adminA.shared.investor'),
      sortable: true,
      sortValue: (o) => personName(s, o.userId, 'en'),
      cell: (o) => (
        <span className="min-w-0">
          <span className="block truncate font-medium text-text">{personName(s, o.userId, lang)}</span>
          <span className="block font-mono text-xs text-text-3">{o.id}</span>
        </span>
      ),
    },
    {
      key: 'lot',
      header: t('adminA.trades.lot'),
      cell: (o) => (
        <span className="flex flex-col gap-0.5">
          {o.lines.map((l, i) => {
            const lot = l.lotId ? s.lots[l.lotId] : undefined;
            const info = lot ? lotStateOn(lot, undefined, rules) : undefined;
            return (
              <span key={i} className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-text">{propertyLabel(s.properties[l.propertyId], lang)}</span>
                <span className="tabular text-text-2">{fmt.num(l.shares)} {t('adminA.shared.shares').toLowerCase()}</span>
                {info && <Badge tone={info.state === 'locked' ? 'danger' : info.state === 'penalty' ? 'warn' : 'success'} size="sm">{info.state === 'locked' ? t('status.locked') : info.state === 'penalty' ? t('adminA.trades.penaltyBand', { band: info.band ?? '' }) : t('status.matured')}</Badge>}
                {lot && <span className="text-text-3">{t('adminA.trades.heldDays', { days: fmt.num(info?.daysHeld ?? 0) })}</span>}
              </span>
            );
          })}
        </span>
      ),
    },
    { key: 'gross', header: t('adminA.trades.gross'), align: 'right', numeric: true, hideBelow: 'md', sortable: true, sortValue: (o) => o.subtotal, cell: (o) => <span className="tabular">{fmt.money(o.subtotal)}</span> },
    { key: 'penalty', header: t('adminA.trades.penalty'), align: 'right', numeric: true, sortable: true, sortValue: (o) => o.penalties, cell: (o) => <span className={o.penalties ? 'tabular text-warn' : 'tabular text-text-3'}>{o.penalties ? `${fmt.money(o.penalties)} (${fmt.pct(o.lines[0]?.penaltyPct ?? 0, 1)})` : '—'}</span> },
    { key: 'net', header: t('adminA.trades.net'), align: 'right', numeric: true, sortable: true, sortValue: (o) => o.total, cell: (o) => <span className="tabular font-medium text-text">{fmt.money(o.total)}</span> },
    {
      key: 'hardship',
      header: t('adminA.trades.hardship'),
      hideBelow: 'sm',
      cell: (o) =>
        o.hardshipOverride ? (
          <Tooltip content={o.adminNote ?? t('adminA.trades.hardship')}>
            <span className="inline-flex"><Badge tone="warn" size="sm" icon={<HeartHandshake />}>{t('adminA.trades.hardship')}</Badge></span>
          </Tooltip>
        ) : (
          <span className="text-xs text-text-3">—</span>
        ),
    },
    { key: 'age', header: t('adminA.shared.waiting'), sortable: true, sortValue: (o) => o.createdAt, cell: (o) => <AgeBadge since={o.createdAt} warnHours={48} slaHours={120} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (o) => (
        <span className="flex justify-end gap-1">
          <Button size="xs" variant="primary" icon={<Check />} disabled={!canApprove} onClick={() => setModal({ kind: 'approve', order: o })}>{t('common.approve')}</Button>
          <Button size="xs" variant="ghost" icon={<X />} disabled={!canApprove} onClick={() => setModal({ kind: 'reject', order: o })}>{t('common.reject')}</Button>
        </span>
      ),
    },
  ];

  const buyColumns: Column<Order>[] = [
    { key: 'investor', header: t('adminA.shared.investor'), cell: (o) => <span className="min-w-0"><span className="block truncate font-medium text-text">{personName(s, o.userId, lang)}</span><span className="block font-mono text-xs text-text-3">{o.id}</span></span> },
    { key: 'lines', header: t('adminA.shared.property'), cell: (o) => <span className="text-xs text-text-2">{o.lines.map((l) => `${propertyLabel(s.properties[l.propertyId], lang)} × ${fmt.num(l.shares)}`).join(', ')}</span> },
    { key: 'total', header: t('adminA.shared.total'), align: 'right', numeric: true, sortable: true, sortValue: (o) => o.total, cell: (o) => <span className="tabular font-medium">{fmt.money(o.total)}</span> },
    { key: 'status', header: t('adminA.shared.status'), cell: (o) => <StatusChip status={o.status} size="sm" /> },
    { key: 'updated', header: t('adminA.trades.updated'), hideBelow: 'md', sortable: true, sortValue: (o) => o.updatedAt, cell: (o) => <span className="text-xs text-text-3">{fmt.dateTime(o.updatedAt)}</span> },
    { key: 'approvedBy', header: t('adminA.shared.decidedBy'), hideBelow: 'lg', cell: (o) => <span className="text-xs text-text-2">{o.approvedBy ? personName(s, o.approvedBy, lang) : '—'}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (o) => (o.paymentId ? <Link to={`/admin/payments/${o.paymentId}`} className="text-xs">{o.status === 'verifying' ? t('common.verify') : t('adminA.trades.viewPayment')}</Link> : null),
    },
  ];

  const tapeColumns: Column<Trade>[] = [
    { key: 'at', header: t('adminA.trades.time'), sortable: true, sortValue: (x) => x.at, cell: (x) => <span className="tabular text-xs text-text-2">{fmt.dateTime(x.at)}</span> },
    { key: 'side', header: t('adminA.trades.side'), cell: (x) => <Badge tone={x.side === 'buy' ? 'success' : 'warn'} size="sm">{x.side === 'buy' ? t('adminA.trades.buy') : t('adminA.trades.sell')}</Badge> },
    { key: 'property', header: t('adminA.shared.property'), cell: (x) => <span className="text-text">{propertyLabel(s.properties[x.propertyId], lang)}</span> },
    { key: 'shares', header: t('adminA.shared.shares'), align: 'right', numeric: true, cell: (x) => <span className="tabular">{fmt.num(x.shares)}</span> },
    { key: 'price', header: t('adminA.shared.unitPrice'), align: 'right', numeric: true, cell: (x) => <span className="tabular">{fmt.money(x.unitPrice)}</span> },
    { key: 'value', header: t('adminA.shared.total'), align: 'right', numeric: true, cell: (x) => <span className="tabular font-medium">{fmt.money(x.shares * x.unitPrice)}</span> },
    { key: 'who', header: t('adminA.shared.investor'), hideBelow: 'md', cell: (x) => <span className="text-xs text-text-2">{x.investorDisplay}</span> },
  ];

  return (
    <>
      <PageHeader
        title={t('admin.trades')}
        subtitle={windowOpen ? t('adminA.trades.windowOpen', { label: windowOpen.label }) : t('adminA.trades.windowClosed', { label: nextWindow.label })}
        meta={<Badge tone="brand" className="tabular">{fmt.num(sellbacks.length)}</Badge>}
        actions={
          <Button size="sm" variant="secondary" icon={<HeartHandshake />} disabled={!canApprove} onClick={() => setModal({ kind: 'hardship' })}>
            {t('adminA.trades.grantHardship')}
          </Button>
        }
      />
      <RoleGate permission="trades.approve" className="mb-4">{null}</RoleGate>

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile size="sm" label={t('adminA.trades.pendingSellBacks')} value={fmt.num(sellbacks.length)} hint={fmt.money(pendingValue, { short: true })} />
        <KpiTile size="sm" label={t('adminA.trades.hardshipRequests')} value={fmt.num(hardshipCount)} hint={t('adminA.trades.hardshipHint')} />
        <KpiTile size="sm" label={t('adminA.trades.todayBuyVolume')} value={fmt.money(buyVolume, { short: true })} hint={t('adminA.trades.tradesCount', { count: fmt.num(tape.filter((x) => x.side === 'buy').length) })} />
        <KpiTile size="sm" label={t('adminA.trades.todaySellVolume')} value={fmt.money(sellVolume, { short: true })} hint={t('adminA.trades.tradesCount', { count: fmt.num(tape.filter((x) => x.side === 'sell').length) })} />
      </section>

      <Tabs<Tab>
        size="sm"
        value={tab}
        onChange={setTab}
        className="mb-3"
        items={[
          { value: 'sellbacks', label: t('adminA.trades.tabSellBacks'), count: fmt.num(sellbacks.length) },
          { value: 'buys', label: t('adminA.trades.tabBuys'), count: fmt.num(buys.length) },
          { value: 'tape', label: t('adminA.trades.tabTape'), count: fmt.num(tape.length) },
          { value: 'overrides', label: t('adminA.trades.tabOverrides'), count: fmt.num(overrides.length) },
        ]}
      />

      {tab === 'sellbacks' && (
        <>
          {hardshipCount > 0 && <InfoBanner tone="warn" className="mb-3" title={t('adminA.trades.hardshipBanner', { count: fmt.num(hardshipCount) })}>{t('adminA.trades.hardshipBannerHint')}</InfoBanner>}
          <QueueTable<Order> rows={filteredSell} columns={sellColumns} rowKey={(o) => o.id} search={{ value: q, onChange: setQ, placeholder: t('adminA.trades.searchPlaceholder') }} emptyTitle={t('adminA.trades.emptySell')} emptyDescription={t('adminA.trades.emptySellHint')} caption={t('adminA.trades.tabSellBacks')} />
        </>
      )}
      {tab === 'buys' && <QueueTable<Order> rows={buys} columns={buyColumns} rowKey={(o) => o.id} emptyTitle={t('adminA.trades.emptyBuys')} emptyDescription={t('adminA.trades.emptyBuysHint')} caption={t('adminA.trades.tabBuys')} pageSize={20} />}
      {tab === 'tape' && <QueueTable<Trade> rows={tape} columns={tapeColumns} rowKey={(x) => x.id} emptyTitle={t('adminA.trades.emptyTape')} emptyDescription={t('adminA.trades.emptyTapeHint')} caption={t('adminA.trades.tabTape')} pageSize={25} />}
      {tab === 'overrides' && (
        <div className="rounded-lg border border-line bg-surface p-4">
          {overrides.length === 0 ? (
            <p className="text-sm text-text-3">{t('adminA.trades.emptyOverrides')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {overrides.map((e: AuditEntry) => (
                <AuditEntryRow key={e.id} entry={e} />
              ))}
            </ul>
          )}
        </div>
      )}

      {modal?.kind === 'approve' && (
        <NoteModal open onClose={() => setModal(null)} onConfirm={(note) => approve(modal.order, note)} loading={busy} required={!!modal.order.hardshipOverride} title={t('adminA.trades.approveTitle')} description={modal.order.hardshipOverride ? t('adminA.trades.approveHardshipHint') : t('adminA.trades.approveHint', { amount: fmt.money(modal.order.total) })} confirmLabel={t('common.approve')}>
          <dl className="divide-y divide-line text-sm">
            <div className="flex justify-between py-1.5"><dt className="text-text-3">{t('adminA.trades.gross')}</dt><dd className="tabular">{fmt.money(modal.order.subtotal)}</dd></div>
            <div className="flex justify-between py-1.5"><dt className="text-text-3">{t('adminA.trades.penalty')}</dt><dd className="tabular text-warn">{fmt.money(modal.order.penalties)}</dd></div>
            <div className="flex justify-between py-1.5"><dt className="text-text-3">{t('adminA.trades.net')}</dt><dd className="tabular font-semibold">{fmt.money(modal.order.total)}</dd></div>
            {modal.order.adminNote && <div className="py-1.5 text-xs text-text-2">{t('adminA.trades.investorReason')}: {modal.order.adminNote}</div>}
          </dl>
        </NoteModal>
      )}
      {modal?.kind === 'reject' && <NoteModal open onClose={() => setModal(null)} onConfirm={(note) => reject(modal.order, note)} loading={busy} danger title={t('adminA.trades.rejectTitle')} description={t('adminA.trades.rejectHint')} label={t('adminA.shared.reason')} confirmLabel={t('common.reject')} />}
      {modal?.kind === 'hardship' && <HardshipModal open onClose={() => setModal(null)} initialLotId={modal.lotId} />}
    </>
  );
}
