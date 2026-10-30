import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Checkbox, KpiTile, Select, Tabs, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { PAYMENT_METHOD_INFO, settingsOf, usePlatform, useReady, type Payment, type PaymentMethod, type PaymentStatus } from '@/data';
import { AgeBadge, MakerCheckerBadge, PageLoading, QueueTable, RoleGate, StatusChip, makerCheckerState, personName, useFmt, useStaff } from '@/admin/features/shared';
import { checkReference } from '@/admin/features/payments/referenceCheck';
import { ManualPayments, isManualReceipt } from '@/admin/features/payments/ManualPayments';
import { Button } from '@/components/ui';

type StatusTab = 'awaiting_verification' | 'verified' | 'rejected' | 'refunded' | 'all' | 'manual';
const TABS: StatusTab[] = ['awaiting_verification', 'manual', 'verified', 'rejected', 'refunded', 'all'];
const SLA_HOURS = 24;

export default function PaymentsPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const navigate = useNavigate();
  const { staffId } = useStaff();
  const settings = settingsOf(s);
  const [tab, setTab] = useState<StatusTab>('awaiting_verification');
  const [method, setMethod] = useState<'all' | PaymentMethod>('all');
  const [aboveOnly, setAboveOnly] = useState(false);
  const [q, setQ] = useState('');

  const all = useMemo(() => Object.values(s.payments).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)), [s.payments]);
  const awaiting = useMemo(() => all.filter((p) => p.status === 'awaiting_verification'), [all]);
  const counts = useMemo(() => {
    const c: Record<StatusTab, number> = { awaiting_verification: 0, verified: 0, rejected: 0, refunded: 0, all: all.length, manual: 0 };
    for (const p of all) {
      c[p.status as PaymentStatus]++;
      if (isManualReceipt(p) && p.status === 'awaiting_verification') c.manual++;
    }
    return c;
  }, [all]);
  const slaBreaches = awaiting.filter((p) => Date.now() - new Date(p.submittedAt).getTime() > SLA_HOURS * 3_600_000).length;
  const slaPct = awaiting.length ? ((awaiting.length - slaBreaches) / awaiting.length) * 100 : 100;
  const awaitingChecker = awaiting.filter((p) => makerCheckerState(p, settings.makerCheckerThreshold) === 'awaiting_checker').length;
  const awaitingAmount = awaiting.reduce((a, p) => a + p.amount, 0);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const base = tab === 'all' || tab === 'manual' ? [...all].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)) : tab === 'awaiting_verification' ? awaiting : all.filter((p) => p.status === tab).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return base.filter((p) => {
      if (method !== 'all' && p.method !== method) return false;
      if (aboveOnly && p.amount < settings.makerCheckerThreshold) return false;
      if (needle) {
        const name = personName(s, p.userId, 'en').toLowerCase();
        if (!(p.id.toLowerCase().includes(needle) || (p.reference ?? '').toLowerCase().includes(needle) || name.includes(needle) || p.orderId.toLowerCase().includes(needle))) return false;
      }
      return true;
    });
  }, [all, awaiting, tab, method, aboveOnly, q, s, settings.makerCheckerThreshold]);

  const columns: Column<Payment>[] = [
    {
      key: 'investor',
      header: t('adminA.shared.investor'),
      sortable: true,
      sortValue: (p) => personName(s, p.userId, 'en'),
      cell: (p) => (
        <span className="min-w-0">
          <span className="block truncate font-medium text-text">{personName(s, p.userId, lang)}</span>
          <span className="block truncate font-mono text-xs text-text-3">{p.id}</span>
        </span>
      ),
    },
    { key: 'method', header: t('payments.method'), sortable: true, sortValue: (p) => p.method, cell: (p) => <Badge tone="neutral" size="sm">{lang === 'bn' ? PAYMENT_METHOD_INFO[p.method].labelBn : PAYMENT_METHOD_INFO[p.method].label}</Badge> },
    { key: 'amount', header: t('payments.amount'), align: 'right', numeric: true, sortable: true, sortValue: (p) => p.amount, cell: (p) => <span className="font-medium tabular text-text">{fmt.money(p.amount)}</span> },
    {
      key: 'reference',
      header: t('payments.reference'),
      hideBelow: 'md',
      cell: (p) => {
        const c = checkReference(s, p);
        const tone = c.verdict === 'valid' ? 'success' : c.verdict === 'invalid' ? 'danger' : c.verdict === 'missing' ? 'warn' : 'neutral';
        return (
          <span className="flex items-center gap-1.5">
            <span className="font-mono text-xs text-text-2">{p.reference ?? (p.slipDataUrl ? t('payments.slip') : '—')}</span>
            {c.verdict !== 'not_required' && <Badge tone={tone} size="sm">{t(`adminA.payments.ref.${c.verdict}`)}</Badge>}
            {c.duplicates.length > 0 && <Badge tone="danger" size="sm">{t('adminA.payments.ref.duplicate')}</Badge>}
          </span>
        );
      },
    },
    { key: 'age', header: t('adminA.shared.waiting'), sortable: true, sortValue: (p) => p.submittedAt, cell: (p) => (p.status === 'awaiting_verification' ? <AgeBadge since={p.submittedAt} warnHours={12} slaHours={SLA_HOURS} /> : <span className="text-xs text-text-3">{fmt.dateTime(p.verifiedAt ?? p.submittedAt)}</span>) },
    {
      key: 'mc',
      header: t('adminA.payments.makerChecker'),
      hideBelow: 'lg',
      cell: (p) => {
        const st = makerCheckerState(p, settings.makerCheckerThreshold);
        return (
          <span className="flex flex-col gap-0.5">
            <MakerCheckerBadge state={st} makerName={p.verifiedBy ? personName(s, p.verifiedBy, lang) : undefined} checkerName={p.checkedBy ? personName(s, p.checkedBy, lang) : undefined} tooltip={false} />
            {st === 'awaiting_checker' && p.verifiedBy === staffId && <span className="text-2xs text-warn">{t('adminA.payments.youAreMaker')}</span>}
          </span>
        );
      },
    },
    { key: 'status', header: t('adminA.shared.status'), hideBelow: 'sm', cell: (p) => <StatusChip status={p.status} size="sm" /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (p) => (
        <Button size="xs" variant={p.status === 'awaiting_verification' ? 'primary' : 'ghost'} icon={<Eye />} onClick={(e) => { e.stopPropagation(); navigate(`/admin/payments/${p.id}`); }}>
          {p.status === 'awaiting_verification' ? t('common.verify') : t('common.view')}
        </Button>
      ),
    },
  ];

  if (!ready) return <PageLoading />;

  return (
    <>
      <PageHeader title={t('admin.payments')} subtitle={t('adminA.payments.subtitle', { threshold: fmt.money(settings.makerCheckerThreshold) })} meta={<Badge tone="brand" className="tabular">{fmt.num(awaiting.length)}</Badge>} />
      <RoleGate permission="payments.verify" className="mb-4">{null}</RoleGate>

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('adminA.payments.summary')}>
        <KpiTile size="sm" label={t('adminA.payments.awaiting')} value={fmt.num(awaiting.length)} hint={fmt.money(awaitingAmount, { short: true })} />
        <KpiTile size="sm" label={t('adminA.payments.slaIndicator')} value={fmt.pct(slaPct, 0)} hint={slaBreaches ? t('adminA.payments.slaBreaches', { count: fmt.num(slaBreaches), hours: fmt.num(SLA_HOURS) }) : t('adminA.payments.slaOk', { hours: fmt.num(SLA_HOURS) })} />
        <KpiTile size="sm" label={t('adminA.payments.awaitingChecker')} value={fmt.num(awaitingChecker)} hint={t('adminA.payments.awaitingCheckerHint')} />
        <KpiTile size="sm" label={t('adminA.payments.verifiedTotal')} value={fmt.num(counts.verified)} hint={t('adminA.payments.rejectedCount', { count: fmt.num(counts.rejected) })} />
      </section>

      <Tabs<StatusTab> size="sm" value={tab} onChange={setTab} className="mb-3" items={TABS.map((v) => ({ value: v, label: v === 'all' ? t('common.all') : v === 'manual' ? t('adminA.payments.manual.tab') : t(`status.${v}`), count: fmt.num(counts[v]) }))} />

      {tab === 'manual' ? (
        <ManualPayments />
      ) : (
      <QueueTable<Payment>
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminA.payments.searchPlaceholder') }}
        filters={
          <>
            <Select size="sm" label={t('payments.method')} value={method} onChange={(v) => setMethod(v as typeof method)} options={[{ value: 'all', label: t('common.all') }, ...(Object.keys(PAYMENT_METHOD_INFO) as PaymentMethod[]).map((m) => ({ value: m, label: lang === 'bn' ? PAYMENT_METHOD_INFO[m].labelBn : PAYMENT_METHOD_INFO[m].label }))]} wrapperClassName="w-52" />
            <div className="pb-2">
              <Checkbox label={t('adminA.payments.aboveThreshold', { threshold: fmt.money(settings.makerCheckerThreshold, { short: true }) })} checked={aboveOnly} onChange={(e) => setAboveOnly(e.target.checked)} />
            </div>
          </>
        }
        onRowClick={(p) => navigate(`/admin/payments/${p.id}`)}
        emptyTitle={t('adminA.payments.empty')}
        emptyDescription={t('adminA.payments.emptyHint')}
        caption={t('admin.payments')}
        pageSize={20}
      />
      )}
    </>
  );
}
