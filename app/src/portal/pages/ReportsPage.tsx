import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Download, FileText, Mail, MessageSquare, Printer, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DateRangePicker, RadioGroup, Table, defaultPresets, type Column, type DateRange } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { reports, usePlatform, useReady, type Report, type ReportKind } from '@/data';
import { PageLoading, RiskNote } from '@/portal/features/shared';
import { DeliveryDrawer } from '@/portal/features/reports/DeliveryDrawer';
import { downloadText, openPrintWindow, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

const KINDS: ReportKind[] = ['portfolio_statement', 'tax_summary', 'trade_history', 'appreciation'];

export default function ReportsPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId, user } = usePortalUser();
  const run = useRunAction();
  const [kind, setKind] = useState<ReportKind>('portfolio_statement');
  const [range, setRange] = useState<DateRange>(() => ({ from: dayjs().subtract(89, 'day').format('YYYY-MM-DD'), to: dayjs().format('YYYY-MM-DD') }));
  const [format, setFormat] = useState<'pdf' | 'csv'>('pdf');
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState<Report | undefined>();

  const mine = useMemo(() => Object.values(s.reports).filter((r) => r.userId === userId).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)), [s.reports, userId]);
  const rangeError = range.from && range.to && range.from > range.to ? t('portalB.reports.rangeError') : undefined;

  if (!ready) return <PageLoading />;

  const deliver = (html: string, csv: string, fmtKind: 'pdf' | 'csv', r: Report) => {
    const name = `${r.kind}-${r.periodFrom.slice(0, 10)}-${r.periodTo.slice(0, 10)}`;
    if (fmtKind === 'csv') downloadText(csv, `${name}.csv`, 'text/csv;charset=utf-8');
    else if (!openPrintWindow(html, true)) downloadText(html, `${name}.html`, 'text/html;charset=utf-8');
  };

  const generate = () => {
    if (!userId || rangeError) return;
    setBusy(true);
    const periodFrom = range.from ? dayjs(range.from).startOf('day').toISOString() : undefined;
    const periodTo = range.to ? dayjs(range.to).endOf('day').toISOString() : undefined;
    const res = run(reports.generateReport({ kind, userId, periodFrom, periodTo, format }), { title: t('portalB.reports.generated'), description: t('portalB.reports.generatedHint') });
    setBusy(false);
    if (res) deliver(res.html, res.csv, format, res.report);
  };

  const reopen = (r: Report, as: 'pdf' | 'csv') => {
    const res = run(reports.materialiseReport(r.id));
    if (res) deliver(res.html, res.csv, as, res.report);
  };

  const remove = (r: Report) => {
    if (!userId) return;
    run(reports.deleteReport(userId, r.id), { title: t('portalB.reports.deleted') });
  };

  const columns: Column<Report>[] = [
    { key: 'kind', header: t('portalB.reports.report'), cell: (r) => <span className="text-sm font-medium text-text">{t(`reports.${r.kind}`)}</span> },
    { key: 'period', header: t('reports.period'), cell: (r) => <span className="whitespace-nowrap text-sm">{fmt.date(r.periodFrom)} – {fmt.date(r.periodTo)}</span>, hideBelow: 'md' },
    { key: 'generatedAt', header: t('portalB.reports.generatedAt'), sortable: true, cell: (r) => <span className="whitespace-nowrap text-sm">{fmt.dateTime(r.generatedAt)}</span>, hideBelow: 'sm' },
    { key: 'format', header: t('reports.format'), cell: (r) => <Badge tone="neutral" size="sm">{r.format.toUpperCase()}</Badge> },
    {
      key: 'delivery',
      header: t('portalB.reports.delivery'),
      cell: (r) => (
        <button type="button" onClick={() => setDelivery(r)} className="inline-flex items-center gap-1.5 rounded-xs focus-visible:outline-none focus-visible:shadow-focus" aria-label={t('portalB.reports.deliveryTitle')}>
          <Badge tone={r.deliveredEmail ? 'success' : 'neutral'} size="sm" icon={<Mail />}>{t('notifications.email')}</Badge>
          <Badge tone={r.deliveredSms ? 'success' : 'neutral'} size="sm" icon={<MessageSquare />}>{t('notifications.sms')}</Badge>
        </button>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <Button size="xs" variant="ghost" icon={<Printer />} onClick={() => reopen(r, 'pdf')}>{t('portalB.reports.pdf')}</Button>
          <Button size="xs" variant="ghost" icon={<Download />} onClick={() => reopen(r, 'csv')}>{t('portalB.reports.csv')}</Button>
          <Button size="xs" variant="ghost" iconOnly aria-label={t('common.delete')} icon={<Trash2 />} onClick={() => remove(r)} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t('nav.reports')} subtitle={t('portalB.reports.subtitle')} compact />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card padding="md" className="h-fit">
          <h2 className="mb-3 font-display text-base font-semibold text-text">{t('portalB.reports.generateTitle')}</h2>
          <div className="flex flex-col gap-4">
            <RadioGroup<ReportKind>
              label={t('portalB.reports.report')}
              variant="list"
              value={kind}
              onChange={setKind}
              options={KINDS.map((k) => ({ value: k, label: t(`reports.${k}`), description: t(`portalB.reports.kindHint.${k}`) }))}
            />
            <DateRangePicker label={t('reports.period')} value={range} onChange={setRange} presets={defaultPresets()} max={dayjs().format('YYYY-MM-DD')} error={rangeError} />
            <RadioGroup<'pdf' | 'csv'>
              label={t('reports.format')}
              variant="inline"
              value={format}
              onChange={setFormat}
              options={[
                { value: 'pdf', label: t('portalB.reports.pdfOption') },
                { value: 'csv', label: t('portalB.reports.csvOption') },
              ]}
            />
            <div className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs text-text-2">
              <p className="font-medium text-text">{t('portalB.reports.deliveryNoteTitle')}</p>
              <p className="mt-0.5">{t('portalB.reports.deliveryNote', { email: user?.email ?? '' })}</p>
            </div>
            <RiskNote />
            <Button icon={<FileText />} loading={busy} disabled={!!rangeError} onClick={generate} fullWidth>{t('reports.generate')}</Button>
          </div>
        </Card>
        <div>
          <h2 className="mb-3 font-display text-base font-semibold text-text">{t('portalB.reports.history')}</h2>
          <Table columns={columns} rows={mine} rowKey={(r) => r.id} defaultSort={{ key: 'generatedAt', direction: 'desc' }} pageSize={10} emptyIcon={<FileText />} emptyTitle={t('portalB.reports.empty')} emptyDescription={t('portalB.reports.emptyHint')} caption={t('nav.reports')} />
        </div>
      </div>
      <DeliveryDrawer open={!!delivery} report={delivery} onClose={() => setDelivery(undefined)} />
    </>
  );
}
