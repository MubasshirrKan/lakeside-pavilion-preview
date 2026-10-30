// Manual payments: receipt screenshots uploaded by investors, reconciled against an
// uploaded collection-account statement. The analysis is a scripted demo: the statement
// rows come from manualReceipts.ts (as if extracted from the upload) and every receipt is
// matched on its transaction id, which is the only field that separates payments made
// under the same name at the same second, or twice from the same account.

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BadgeCheck, CheckCircle2, FileSearch, Link2, RotateCcw, ScanLine, Sparkles, Upload } from 'lucide-react';
import { Badge, Button, Card, FileUpload, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { payments as paymentActions, usePlatform, type Payment } from '@/data';
import { COLLECTION_ACCOUNT, COLLECTION_BANK, MANUAL_RECEIPTS, MANUAL_RECEIPT_DATE, type ManualReceipt } from '@/data/manualReceipts';
import { personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { cn } from '@/lib/cn';

export const RECEIPT_PREFIX = '/uploads/receipts/';
export const isManualReceipt = (p: Payment): boolean => !!p.slipDataUrl && p.slipDataUrl.startsWith(RECEIPT_PREFIX);

type Phase = 'idle' | 'reading' | 'extracting' | 'scanning' | 'matching' | 'done';

interface StatementRow {
  time: string;
  particulars: string;
  ref: string;
  credit: number;
  debit: number;
}

/** Statement lines in the order a reader would extract them: the 20 receipts plus two lines with no receipt behind them. */
function statementRows(): StatementRow[] {
  const rows: StatementRow[] = MANUAL_RECEIPTS.map((r) => ({
    time: r.at.slice(11, 19),
    particulars: `${r.bank === 'SDB' ? 'FT' : 'NPSB'} CR FROM ${r.name.toUpperCase()} A/C ...${r.fromAccount.split(' ').pop()}`,
    ref: r.trxId,
    credit: r.amount,
    debit: 0,
  }));
  rows.push({ time: '17:30:00', particulars: 'NPSB CR FROM HOSSAIN TRADERS A/C ...4471 (RENT ADVANCE)', ref: 'DCBFT26309917', credit: 85_000, debit: 0 });
  rows.push({ time: '18:00:00', particulars: 'ACCOUNT MAINTENANCE FEE OCT-26 INCL. VAT', ref: 'SDBCHG2610310001', credit: 0, debit: 345 });
  return rows.sort((a, b) => a.time.localeCompare(b.time));
}

const STEP_MS = { read: 2400, extractRow: 110, scanReceipt: 230, matchReceipt: 160 };

export function ManualPayments() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();

  const byTrx = useMemo(() => new Map(MANUAL_RECEIPTS.map((r) => [r.trxId, r])), []);
  // in the order the transfers were made (receipt time), not the order the screenshots were uploaded
  const receipts = useMemo(() => Object.values(s.payments).filter(isManualReceipt).sort((a, b) => (byTrx.get(a.reference ?? '')?.at ?? a.submittedAt).localeCompare(byTrx.get(b.reference ?? '')?.at ?? b.submittedAt) || (byTrx.get(a.reference ?? '')?.no ?? 0) - (byTrx.get(b.reference ?? '')?.no ?? 0)), [s.payments, byTrx]);
  const rows = useMemo(statementRows, []);

  const [file, setFile] = useState<UploadedFile | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [readPct, setReadPct] = useState(0);
  const [extracted, setExtracted] = useState(0);
  const [scanned, setScanned] = useState(0);
  const [matched, setMatched] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const reset = () => {
    clearTimers();
    setPhase('idle');
    setReadPct(0);
    setExtracted(0);
    setScanned(0);
    setMatched(0);
  };

  /** The scripted pipeline: read the statement, extract its rows, read each receipt, match on the transaction id. */
  const analyse = () => {
    if (!file) return;
    reset();
    setPhase('reading');
    const ticks = 24;
    for (let i = 1; i <= ticks; i++) later(() => setReadPct(Math.round((i / ticks) * 100)), (STEP_MS.read / ticks) * i);
    let at = STEP_MS.read + 200;
    later(() => setPhase('extracting'), at);
    rows.forEach((_, i) => later(() => setExtracted(i + 1), at + STEP_MS.extractRow * (i + 1)));
    at += STEP_MS.extractRow * rows.length + 500;
    later(() => setPhase('scanning'), at);
    receipts.forEach((_, i) => later(() => setScanned(i + 1), at + STEP_MS.scanReceipt * (i + 1)));
    at += STEP_MS.scanReceipt * receipts.length + 500;
    later(() => setPhase('matching'), at);
    receipts.forEach((_, i) => later(() => setMatched(i + 1), at + STEP_MS.matchReceipt * (i + 1)));
    at += STEP_MS.matchReceipt * receipts.length + 400;
    later(() => setPhase('done'), at);
  };

  const approve = (p: Payment, r: ManualReceipt | undefined) => {
    if (!staffId) return;
    setBusyId(p.id);
    const res = paymentActions.verifyPayment(staffId, p.id, r ? t('adminA.payments.manual.approveNote', { trx: r.trxId }) : undefined);
    setBusyId(null);
    run(res, { title: t('adminA.payments.verifiedToast', { amount: fmt.money(p.amount) }), description: res.ok && res.data.order ? t('adminA.payments.orderConfirmed', { id: res.data.order.id }) : undefined });
  };

  // Groups that defeat name/time/account matching, called out in the results.
  const sameNameTime = useMemo(() => {
    const groups = new Map<string, ManualReceipt[]>();
    for (const r of MANUAL_RECEIPTS) {
      const k = `${r.name}|${r.at}`;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    return [...groups.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length)[0] ?? [];
  }, []);
  const sameAccount = useMemo(() => {
    const groups = new Map<string, ManualReceipt[]>();
    for (const r of sameNameTime) groups.set(r.fromAccount, [...(groups.get(r.fromAccount) ?? []), r]);
    return [...groups.values()].find((g) => g.length > 1) ?? [];
  }, [sameNameTime]);
  const matchedRefs = useMemo(() => new Set(receipts.map((p) => p.reference)), [receipts]);
  const unmatchedRows = rows.filter((r) => !matchedRefs.has(r.ref));
  const awaitingCount = receipts.filter((p) => p.status === 'awaiting_verification').length;
  const running = phase !== 'idle' && phase !== 'done';
  const canApprove = can('payments.verify');

  const stepState = (step: Phase): 'done' | 'current' | 'todo' => {
    const order: Phase[] = ['reading', 'extracting', 'scanning', 'matching', 'done'];
    const i = order.indexOf(step);
    const cur = order.indexOf(phase);
    if (phase === 'idle') return 'todo';
    return i < cur || phase === 'done' ? 'done' : i === cur ? 'current' : 'todo';
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Upload + run */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card padding="md">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-text">{t('adminA.payments.manual.uploadTitle')}</h3>
              <p className="mt-0.5 text-xs text-text-3">{t('adminA.payments.manual.uploadHint', { bank: COLLECTION_BANK, account: COLLECTION_ACCOUNT })}</p>
            </div>
            <Badge tone="brand" size="sm">{t('adminA.payments.manual.receiptsWaiting', { count: fmt.num(awaitingCount) })}</Badge>
          </div>
          <FileUpload accept="image/*,.pdf" maxSize={8 * 1024 * 1024} value={file} onChange={(files) => { setFile(files[0] ?? null); reset(); }} label={t('adminA.payments.manual.uploadLabel')} hint={t('adminA.payments.manual.uploadFormats')} disabled={running} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={<Sparkles />} disabled={!file || running} loading={running} onClick={analyse}>
              {running ? t('adminA.payments.manual.running') : t('adminA.payments.manual.analyse')}
            </Button>
            {phase === 'done' && (
              <Button variant="ghost" size="sm" icon={<RotateCcw />} onClick={reset}>
                {t('adminA.payments.manual.runAgain')}
              </Button>
            )}
            {!file && <span className="text-xs text-text-3">{t('adminA.payments.manual.noStatement')}</span>}
          </div>
        </Card>

        {/* Pipeline */}
        <Card padding="md">
          <h3 className="mb-3 text-sm font-semibold text-text">{t('adminA.payments.manual.pipeline')}</h3>
          <ol className="flex flex-col gap-2.5">
            {([
              ['reading', <ScanLine key="i" />, t('adminA.payments.manual.step.read'), phase === 'reading' ? `${readPct}%` : stepState('reading') === 'done' ? '100%' : ''],
              ['extracting', <FileSearch key="i" />, t('adminA.payments.manual.step.extract'), stepState('extracting') === 'todo' ? '' : t('adminA.payments.manual.rowsFound', { count: fmt.num(extracted), total: fmt.num(rows.length) })],
              ['scanning', <ScanLine key="i" />, t('adminA.payments.manual.step.scan'), stepState('scanning') === 'todo' ? '' : t('adminA.payments.manual.receiptsRead', { count: fmt.num(scanned), total: fmt.num(receipts.length) })],
              ['matching', <Link2 key="i" />, t('adminA.payments.manual.step.match'), stepState('matching') === 'todo' ? '' : t('adminA.payments.manual.matchedCount', { count: fmt.num(matched), total: fmt.num(receipts.length) })],
            ] as [Phase, React.ReactNode, string, string][]).map(([key, icon, label, detail]) => {
              const st = stepState(key);
              return (
                <li key={key} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors', st === 'current' ? 'border-brand/40 bg-brand/5' : st === 'done' ? 'border-success/30 bg-success/5' : 'border-line')}>
                  <span className={cn('grid size-8 place-items-center rounded-full [&>svg]:size-4', st === 'done' ? 'bg-success text-white' : st === 'current' ? 'bg-brand text-white' : 'bg-surface-2 text-text-3')}>
                    {st === 'done' ? <CheckCircle2 /> : icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm font-medium', st === 'todo' ? 'text-text-3' : 'text-text')}>{label}</span>
                    {detail && <span className="block text-xs tabular text-text-3">{detail}</span>}
                  </span>
                  {st === 'current' && <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden />}
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      {/* Live stage: what the reader is looking at right now */}
      {running && (
        <Card padding="md" className="lp-rise">
          {phase === 'reading' && (
            <div className="grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="relative overflow-hidden rounded-lg border border-line bg-surface-2">
                {file?.dataUrl.startsWith('data:image') ? <img src={file.dataUrl} alt="" className="block h-64 w-full object-cover object-top" /> : <div className="grid h-64 place-items-center text-xs text-text-3">{file?.name}</div>}
                <span className="lp-scanline" />
              </div>
              <div>
                <p className="text-sm font-medium text-text">{t('adminA.payments.manual.readingTitle')}</p>
                <p className="mt-1 text-xs text-text-3">{file?.name}</p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand transition-[width] duration-100" style={{ width: `${readPct}%` }} /></div>
                <p className="mt-2 text-xs tabular text-text-2">{readPct}% · {t('adminA.payments.manual.readingHint')}</p>
              </div>
            </div>
          )}
          {phase === 'extracting' && (
            <div>
              <p className="mb-2 text-sm font-medium text-text">{t('adminA.payments.manual.extractingTitle')}</p>
              <div className="max-h-72 overflow-auto rounded-lg border border-line scroll-thin">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-surface-2 text-text-3"><tr><th className="px-2 py-1.5 text-left font-semibold">{t('adminA.payments.manual.col.time')}</th><th className="px-2 py-1.5 text-left font-semibold">{t('adminA.payments.manual.col.particulars')}</th><th className="px-2 py-1.5 text-left font-semibold">{t('adminA.payments.manual.col.trx')}</th><th className="px-2 py-1.5 text-right font-semibold">{t('adminA.payments.manual.col.credit')}</th></tr></thead>
                  <tbody>
                    {rows.slice(0, extracted).map((r) => (
                      <tr key={r.ref} className="lp-rise border-t border-line">
                        <td className="px-2 py-1.5 tabular text-text-2">{r.time}</td>
                        <td className="px-2 py-1.5 text-text">{r.particulars}</td>
                        <td className="px-2 py-1.5 font-mono text-text-2">{r.ref}</td>
                        <td className="px-2 py-1.5 text-right tabular font-medium">{r.credit ? fmt.money(r.credit) : <span className="text-danger">−{fmt.money(r.debit)}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {phase === 'scanning' && (() => {
            const p = receipts[Math.min(scanned, receipts.length - 1)];
            const r = p?.reference ? byTrx.get(p.reference) : undefined;
            return (
              <div className="grid gap-4 md:grid-cols-[150px_1fr]">
                <div className="relative overflow-hidden rounded-lg border border-line bg-surface-2">
                  {p?.slipDataUrl && <img key={p.id} src={p.slipDataUrl} alt="" className="lp-rise block h-72 w-full object-cover object-top" />}
                  <span className="lp-scanline" />
                </div>
                <div>
                  <p className="text-sm font-medium text-text">{t('adminA.payments.manual.scanningTitle', { n: fmt.num(Math.min(scanned + 1, receipts.length)), total: fmt.num(receipts.length) })}</p>
                  {r && (
                    <dl key={r.trxId} className="lp-rise mt-3 grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-text-3">{t('adminA.payments.manual.field.payer')}</dt><dd className="font-medium text-text">{r.name}</dd>
                      <dt className="text-text-3">{t('adminA.payments.manual.field.bank')}</dt><dd className="text-text">{r.bankName} · {r.fromMasked}</dd>
                      <dt className="text-text-3">{t('adminA.payments.manual.field.time')}</dt><dd className="tabular text-text">{MANUAL_RECEIPT_DATE} {r.at.slice(11, 19)}</dd>
                      <dt className="text-text-3">{t('payments.amount')}</dt><dd className="tabular font-medium text-text">{fmt.money(r.amount)}</dd>
                      <dt className="text-text-3">{t('adminA.payments.manual.col.trx')}</dt><dd className="font-mono font-medium text-brand">{r.trxId}</dd>
                    </dl>
                  )}
                </div>
              </div>
            );
          })()}
          {phase === 'matching' && (
            <div>
              <p className="mb-2 text-sm font-medium text-text">{t('adminA.payments.manual.matchingTitle')}</p>
              <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
                {receipts.slice(0, matched).map((p) => (
                  <li key={p.id} className="lp-pop flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-2.5 py-1.5 text-xs">
                    <CheckCircle2 className="size-4 text-success" aria-hidden />
                    <span className="truncate font-mono">{p.reference}</span>
                    <span className="ml-auto tabular text-text-2">{fmt.money(p.amount, { short: true })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      {/* Results */}
      {phase === 'done' && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <Card padding="sm" className="lp-pop"><p className="text-xs text-text-3">{t('adminA.payments.manual.result.matched')}</p><p className="font-display text-2xl font-semibold tabular text-success">{fmt.num(receipts.length)} / {fmt.num(receipts.length)}</p><p className="text-xs text-text-3">{t('adminA.payments.manual.result.byTrx')}</p></Card>
            <Card padding="sm" className="lp-pop" style={{ animationDelay: '.08s' }}><p className="text-xs text-text-3">{t('adminA.payments.manual.result.collision')}</p><p className="font-display text-2xl font-semibold tabular text-warn">{fmt.num(sameNameTime.length)}</p><p className="text-xs text-text-3">{t('adminA.payments.manual.result.collisionHint', { name: sameNameTime[0]?.name ?? '', time: sameNameTime[0]?.at.slice(11, 19) ?? '', pair: fmt.num(sameAccount.length) })}</p></Card>
            <Card padding="sm" className="lp-pop" style={{ animationDelay: '.16s' }}><p className="text-xs text-text-3">{t('adminA.payments.manual.result.unmatchedRows')}</p><p className="font-display text-2xl font-semibold tabular text-text">{fmt.num(unmatchedRows.length)}</p><p className="text-xs text-text-3">{t('adminA.payments.manual.result.unmatchedHint')}</p></Card>
          </div>

          <Card padding="md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text">{t('adminA.payments.manual.resultsTitle')}</h3>
              <p className="text-xs text-text-3">{t('adminA.payments.manual.resultsHint')}</p>
            </div>
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase tracking-wide text-text-3">
                  <tr>
                    <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.receipt')}</th>
                    <th className="py-2 pr-3 text-left font-semibold">{t('adminA.shared.investor')}</th>
                    <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.time')}</th>
                    <th className="py-2 pr-3 text-right font-semibold">{t('payments.amount')}</th>
                    <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.trx')}</th>
                    <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.statement')}</th>
                    <th className="py-2 text-right font-semibold">{t('adminA.shared.decision')}</th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((p, i) => {
                    const r = p.reference ? byTrx.get(p.reference) : undefined;
                    const row = rows.find((x) => x.ref === p.reference);
                    const inGroup = !!r && sameNameTime.some((g) => g.trxId === r.trxId);
                    const inPair = !!r && sameAccount.some((g) => g.trxId === r.trxId);
                    const verified = p.status === 'verified';
                    return (
                      <tr key={p.id} className="lp-rise border-t border-line align-middle" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                        <td className="py-2 pr-3">
                          <a href={p.slipDataUrl} target="_blank" rel="noopener" className="block w-10 overflow-hidden rounded border border-line bg-surface-2" title={p.id}>
                            <img src={p.slipDataUrl} alt="" className="block aspect-[9/16] w-full object-cover object-top" loading="lazy" />
                          </a>
                        </td>
                        <td className="py-2 pr-3">
                          <span className="block font-medium text-text">{personName(s, p.userId, lang)}</span>
                          <span className="block text-xs text-text-3">{r?.bankName} · {r?.fromMasked}</span>
                          {(inGroup || inPair) && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {inGroup && <Badge tone="warn" size="sm">{t('adminA.payments.manual.flag.sameNameTime')}</Badge>}
                              {inPair && <Badge tone="danger" size="sm">{t('adminA.payments.manual.flag.sameAccount')}</Badge>}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 tabular text-text-2">{r ? `${MANUAL_RECEIPT_DATE} ${r.at.slice(11, 19)}` : fmt.dateTime(p.submittedAt)}</td>
                        <td className="py-2 pr-3 text-right tabular font-medium text-text">{fmt.money(p.amount)}</td>
                        <td className="py-2 pr-3 font-mono text-xs text-text">{p.reference}</td>
                        <td className="py-2 pr-3">
                          {row ? (
                            <span className="flex flex-col gap-0.5">
                              <Badge tone="success" size="sm"><Link2 className="size-3" aria-hidden /> {t('adminA.payments.manual.matchedByTrx')}</Badge>
                              <span className="text-xs tabular text-text-3">{row.time} · {fmt.money(row.credit)}</span>
                            </span>
                          ) : (
                            <Badge tone="danger" size="sm"><AlertTriangle className="size-3" aria-hidden /> {t('adminA.payments.manual.noStatementRow')}</Badge>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          {verified ? (
                            <span className="lp-pop inline-flex items-center gap-1 text-xs font-medium text-success"><BadgeCheck className="size-4" aria-hidden /> {t('adminA.payments.manual.approved')}</span>
                          ) : p.status !== 'awaiting_verification' ? (
                            <span className="text-xs text-text-3">{t(`status.${p.status}`)}</span>
                          ) : (
                            <Button size="xs" variant="primary" icon={<BadgeCheck />} disabled={!canApprove || !row} loading={busyId === p.id} onClick={() => approve(p, r)}>
                              {t('adminA.payments.manual.approve')}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!canApprove && <p className="mt-3 text-xs text-text-3">{t('adminA.payments.permissionBlocked')}</p>}
          </Card>

          {unmatchedRows.length > 0 && (
            <Card padding="md">
              <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.payments.manual.unmatchedTitle')}</h3>
              <ul className="flex flex-col gap-1.5 text-xs">
                {unmatchedRows.map((r) => (
                  <li key={r.ref} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line px-3 py-2">
                    <span className="tabular text-text-2">{r.time}</span>
                    <span className="min-w-0 flex-1 text-text">{r.particulars}</span>
                    <span className="font-mono text-text-3">{r.ref}</span>
                    <span className={cn('tabular font-medium', r.debit ? 'text-danger' : 'text-text')}>{r.debit ? `−${fmt.money(r.debit)}` : fmt.money(r.credit)}</span>
                    <Badge tone="neutral" size="sm">{t('adminA.payments.manual.noReceipt')}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {/* Receipts table before analysis */}
      {phase === 'idle' && (
        <Card padding="md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-text">{t('adminA.payments.manual.receiptsTitle')}</h3>
            <p className="text-xs text-text-3">{t('adminA.payments.manual.receiptsHint')}</p>
          </div>
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-wide text-text-3">
                <tr>
                  <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.receipt')}</th>
                  <th className="py-2 pr-3 text-left font-semibold">{t('adminA.shared.investor')}</th>
                  <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.uploaded')}</th>
                  <th className="py-2 pr-3 text-right font-semibold">{t('payments.amount')}</th>
                  <th className="py-2 pr-3 text-left font-semibold">{t('adminA.payments.manual.col.trx')}</th>
                  <th className="py-2 text-left font-semibold">{t('adminA.shared.status')}</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((p) => (
                  <tr key={p.id} className="border-t border-line align-middle">
                    <td className="py-2 pr-3">
                      <a href={p.slipDataUrl} target="_blank" rel="noopener" className="block w-10 overflow-hidden rounded border border-line bg-surface-2" title={p.id}>
                        <img src={p.slipDataUrl} alt="" className="block aspect-[9/16] w-full object-cover object-top" loading="lazy" />
                      </a>
                    </td>
                    <td className="py-2 pr-3"><span className="block font-medium text-text">{personName(s, p.userId, lang)}</span><span className="block font-mono text-xs text-text-3">{p.id}</span></td>
                    <td className="py-2 pr-3 tabular text-text-2">{fmt.dateTime(p.submittedAt)}</td>
                    <td className="py-2 pr-3 text-right tabular font-medium text-text">{fmt.money(p.amount)}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-text">{p.reference}</td>
                    <td className="py-2"><Badge tone={p.status === 'verified' ? 'success' : p.status === 'awaiting_verification' ? 'warn' : 'neutral'} size="sm">{t(`status.${p.status}`)}</Badge></td>
                  </tr>
                ))}
                {receipts.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-sm text-text-3">{t('adminA.payments.manual.none')}</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-text-3"><Upload className="size-3.5" aria-hidden /> {t('adminA.payments.manual.howTo')}</p>
        </Card>
      )}
    </div>
  );
}
