// Reports: admin monthly report generation, investor reports on behalf of a
// user with the delivery log, and the list of every generated report.

import { useMemo, useState } from 'react';
import { Download, FileBarChart2, Printer, Send, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Input, Select, Switch, Table, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { REPORT_TITLES, reports as reportsApi, usePlatform, type GeneratedReport, type Report, type ReportKind } from '@/data';
import { AuditTrail, InfoBanner, PageGate, QueueTable, Section, Stat, StatusChip, UserPicker, currentMonthValue, displayName, downloadText, monthRange, openPrintWindow, toDateInput, fromDateInput, useActor, useFmt, useRunAction } from '../sharedB';

const INVESTOR_KINDS: ReportKind[] = ['portfolio_statement', 'tax_summary', 'trade_history', 'appreciation', 'owner_statement'];

function ReportTable({ data, lang }: { data: GeneratedReport['data']; lang: 'en' | 'bn' }) {
  const fmt = useFmt();
  const cols: Column<Record<string, string | number>>[] = data.columns.map((c) => ({
    key: c,
    header: c,
    align: data.rows.some((r) => typeof r[c] === 'number') ? 'right' : 'left',
    numeric: data.rows.some((r) => typeof r[c] === 'number'),
    cell: (r) => {
      const v = r[c];
      if (typeof v === 'number') return <span className="tabular">{/\(৳\)/.test(c) ? fmt.bdt(v) : fmt.num(v, Number.isInteger(v) ? 0 : 1)}</span>;
      return <span>{lang === 'bn' ? fmt.digits(String(v ?? '')) : String(v ?? '')}</span>;
    },
  }));
  const rows = data.totals ? [...data.rows, { ...data.totals, __total: 1 }] : data.rows;
  return <Table<Record<string, string | number>> columns={cols} rows={rows} rowKey={(_, i) => String(i)} dense rowClassName={(r) => (r.__total ? 'font-semibold bg-surface-2/60' : undefined)} />;
}

export function ReportsCenter() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('reports.generate');

  // admin monthly
  const [month, setMonth] = useState(currentMonthValue(-1));
  const [adminResult, setAdminResult] = useState<GeneratedReport | null>(null);

  // investor
  const [userId, setUserId] = useState<string | undefined>();
  const [kind, setKind] = useState<ReportKind>('portfolio_statement');
  const [from, setFrom] = useState(toDateInput(new Date(Date.now() - 90 * 86_400_000).toISOString()));
  const [to, setTo] = useState(toDateInput(new Date().toISOString()));
  const [format, setFormat] = useState<'pdf' | 'csv'>('pdf');
  const [deliver, setDeliver] = useState(true);
  const [investorResult, setInvestorResult] = useState<GeneratedReport | null>(null);

  const allReports = useMemo(() => Object.values(s.reports).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)), [s.reports]);
  const deliveryLog = useMemo(() => s.notifications.filter((n) => n.templateKey === 'report_ready' && (!userId || n.userId === userId)).slice(0, 20), [s.notifications, userId]);

  const generateAdmin = () => {
    const { from: pf, to: pt } = monthRange(month);
    const res = run(reportsApi.generateReport({ kind: 'admin_monthly', actorId, periodFrom: pf, periodTo: pt, format: 'pdf', deliver: false }), { title: t('adminB.reports.generated') });
    if (res) setAdminResult(res);
  };
  const generateInvestor = () => {
    if (!userId) return;
    const res = run(reportsApi.generateReport({ kind, userId, actorId, periodFrom: fromDateInput(from), periodTo: fromDateInput(to, true), format, deliver }), { title: deliver ? t('adminB.reports.generatedSent') : t('adminB.reports.generated') });
    if (res) setInvestorResult(res);
  };
  const download = (r: GeneratedReport) => downloadText(`${r.data.kind}-${r.report.periodTo.slice(0, 10)}.csv`, r.csv, 'text/csv;charset=utf-8');
  const print = (r: GeneratedReport) => {
    if (!openPrintWindow(r.html)) run({ ok: false, code: 'POPUP', error: t('adminB.reports.popupBlocked') });
  };
  const openStored = (r: Report) => {
    const res = run(reportsApi.materialiseReport(r.id));
    if (!res) return;
    if (r.format === 'csv') download(res);
    else print(res);
  };

  const reportColumns: Column<Report>[] = [
    { key: 'generatedAt', header: t('adminB.reports.col.generated'), sortable: true, sortValue: (r) => r.generatedAt, cell: (r) => <span className="text-xs">{fmt.dateTime(r.generatedAt)}</span> },
    { key: 'kind', header: t('adminB.reports.col.kind'), cell: (r) => <span className="text-sm">{t(`reports.${r.kind}`)}</span> },
    { key: 'user', header: t('adminB.reports.col.user'), hideBelow: 'md', cell: (r) => (r.userId ? displayName(s.users[r.userId], lang) : <Badge tone="brand" size="sm">{t('adminB.reports.management')}</Badge>) },
    { key: 'period', header: t('reports.period'), hideBelow: 'lg', cell: (r) => <span className="text-xs">{fmt.date(r.periodFrom)} – {fmt.date(r.periodTo)}</span> },
    { key: 'format', header: t('reports.format'), hideBelow: 'sm', cell: (r) => <Badge tone="neutral" size="sm">{r.format.toUpperCase()}</Badge> },
    { key: 'delivered', header: t('adminB.reports.col.delivered'), hideBelow: 'sm', cell: (r) => <span className="flex gap-1">{r.deliveredEmail && <Badge tone="success" size="sm">{t('notifications.email')}</Badge>}{r.deliveredSms && <Badge tone="success" size="sm">{t('notifications.sms')}</Badge>}{!r.deliveredEmail && !r.deliveredSms && <span className="text-xs text-text-3">—</span>}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <Button size="xs" variant="ghost" icon={r.format === 'csv' ? <Download /> : <Printer />} onClick={() => openStored(r)}>{t('common.view')}</Button>
          {manage && <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} className="text-danger" aria-label={t('common.delete')} onClick={() => run(reportsApi.deleteReport(actorId, r.id), { title: t('adminB.reports.deleted') })} />}
        </div>
      ),
    },
  ];

  return (
    <PageGate permission="reports.generate" title={t('admin.reports')}>
      <PageHeader title={t('admin.reports')} subtitle={t('adminB.reports.subtitle')} />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={t('reports.admin_monthly')} subtitle={t('adminB.reports.monthlyHint')} icon={<FileBarChart2 className="size-4" />}>
          <div className="flex flex-wrap items-end gap-2">
            <Input type="month" label={t('reports.period')} value={month} onChange={(e) => setMonth(e.target.value)} max={currentMonthValue()} wrapperClassName="w-48" />
            <Button icon={<FileBarChart2 />} disabled={!manage || !month} onClick={generateAdmin}>{t('reports.generate')}</Button>
          </div>
          {adminResult && <ResultPanel result={adminResult} lang={lang} onCsv={() => download(adminResult)} onPrint={() => print(adminResult)} />}
        </Section>
        <Section title={t('adminB.reports.investorTitle')} subtitle={t('adminB.reports.investorHint')} icon={<Send className="size-4" />}>
          <UserPicker value={userId} onChange={(id) => setUserId(id)} label={t('adminB.reports.investor')} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label={t('adminB.reports.col.kind')} value={kind} onChange={(v) => setKind(v as ReportKind)} options={INVESTOR_KINDS.map((k) => ({ value: k, label: t(`reports.${k}`) }))} hint={REPORT_TITLES[kind]} />
            <Select label={t('reports.format')} value={format} onChange={(v) => setFormat(v as 'pdf' | 'csv')} options={[{ value: 'pdf', label: 'PDF' }, { value: 'csv', label: 'CSV' }]} />
            <Input type="date" label={t('common.from')} value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" label={t('common.to')} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Switch checked={deliver} onChange={setDeliver} label={t('adminB.reports.deliver')} description={t('adminB.reports.deliverHint')} size="sm" />
          <Button icon={<Send />} disabled={!manage || !userId} onClick={generateInvestor}>{deliver ? t('adminB.reports.generateSend') : t('reports.generate')}</Button>
          {investorResult && <ResultPanel result={investorResult} lang={lang} onCsv={() => download(investorResult)} onPrint={() => print(investorResult)} />}
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-text">{t('adminB.reports.deliveryLog')}</h4>
            <ul className="flex max-h-48 flex-col divide-y divide-line overflow-auto text-xs">
              {deliveryLog.length === 0 && <li className="py-2 text-text-3">{t('adminB.reports.noDeliveries')}</li>}
              {deliveryLog.map((n) => (
                <li key={n.id} className="flex items-center gap-2 py-1.5">
                  <Badge tone="neutral" size="sm">{t(`adminB.notifications.channels.${n.channel}`)}</Badge>
                  <span className="min-w-0 flex-1 truncate">{displayName(s.users[n.userId], lang)} · {n.subject ?? n.body}</span>
                  <StatusChip status={n.status} size="sm" />
                  <span className="text-text-3">{fmt.relative(n.sentAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      </div>
      <div className="mt-6 flex flex-col gap-6">
        <QueueTable<Report> title={t('adminB.reports.all')} rows={allReports} columns={reportColumns} rowKey={(r) => r.id} pageSize={10} emptyTitle={t('adminB.reports.none')} />
        <AuditTrail actionPrefix="report." initial={6} compact />
      </div>
    </PageGate>
  );
}

function ResultPanel({ result, lang, onCsv, onPrint }: { result: GeneratedReport; lang: 'en' | 'bn'; onCsv: () => void; onPrint: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  return (
    <div className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-lg border border-line bg-surface-2/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand" size="sm">{result.report.id}</Badge>
        <span className="text-xs text-text-3">{fmt.date(result.report.periodFrom)} – {fmt.date(result.report.periodTo)}</span>
        <span className="ml-auto flex gap-1">
          <Button size="xs" variant="secondary" icon={<Download />} onClick={onCsv}>CSV</Button>
          <Button size="xs" variant="secondary" icon={<Printer />} onClick={onPrint}>{t('adminB.reports.printHtml')}</Button>
        </span>
      </div>
      <p className="text-sm text-text-2">{result.data.summary}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label={t('adminB.reports.rows')} value={fmt.num(result.data.rows.length)} />
        <Stat label={t('notifications.email')} value={result.report.deliveredEmail ? t('status.sent') : '—'} />
        <Stat label={t('notifications.sms')} value={result.report.deliveredSms ? t('status.sent') : '—'} />
      </div>
      <div className="overflow-x-auto">
        <ReportTable data={result.data} lang={lang} />
      </div>
    </div>
  );
}
