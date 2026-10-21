// Reports: build tabular data per kind, produce CSV (and a printable HTML "PDF")
// as blob URLs when the runtime has URL.createObjectURL, record the Report and
// deliver email + SMS notifications (SMS only says to check email).

import { date as fmtDate, money } from '../format.ts';
import { selectAdminKpis, selectLotViews, selectOwnedUnits } from '../selectors.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, PlatformState, Report, ReportKind } from '../types.ts';
import { audit, requireStaff } from './admin.ts';
import { notify } from './notifications.ts';

export type ReportRow = Record<string, string | number>;

export interface ReportData {
  kind: ReportKind;
  title: string;
  columns: string[];
  rows: ReportRow[];
  totals?: ReportRow;
  summary: string;
  periodFrom: string;
  periodTo: string;
}

export const REPORT_TITLES: Record<ReportKind, string> = {
  portfolio_statement: 'Portfolio statement',
  tax_summary: 'Tax summary',
  trade_history: 'Trade history',
  appreciation: 'Appreciation report',
  owner_statement: 'Owner statement',
  admin_monthly: 'Monthly management report',
};

function inRange(iso: string, from: string, to: string): boolean {
  const t = new Date(iso).getTime();
  return t >= new Date(from).getTime() && t <= new Date(to).getTime();
}

/** Pure: build the data for a report. */
export function buildReportData(s: PlatformState, kind: ReportKind, userId: ID | undefined, periodFrom: string, periodTo: string): ReportData {
  const title = REPORT_TITLES[kind];
  const base = { kind, title, periodFrom, periodTo };
  switch (kind) {
    case 'portfolio_statement': {
      const views = userId ? selectLotViews(s, userId, periodTo, true) : [];
      const rows = views.map((v) => ({
        Property: v.property.name,
        Shares: v.lot.shares,
        'Purchase date': v.lot.purchasedAt.slice(0, 10),
        'Unit price (৳)': v.lot.unitPrice,
        'Invested (৳)': v.invested,
        'Buy-back price (৳)': v.property.buyBackPrice,
        'Value (৳)': v.lot.status === 'sold' ? 0 : v.value,
        'Appreciation (৳)': v.lot.status === 'sold' ? 0 : v.appreciation,
        Status: v.lot.status === 'sold' ? 'Sold' : v.lot.status === 'pending_sale' ? 'Sell-back pending' : v.state === 'free' ? 'Matured' : v.state === 'penalty' ? `Early exit ${v.penaltyPct}%` : 'Locked',
        'Matures on': v.lot.maturesAt.slice(0, 10),
      }));
      const active = views.filter((v) => v.lot.status !== 'sold');
      const invested = active.reduce((a, v) => a + v.invested, 0);
      const value = active.reduce((a, v) => a + v.value, 0);
      return { ...base, columns: Object.keys(rows[0] ?? { Property: '' }), rows, totals: { Property: 'Total', 'Invested (৳)': invested, 'Value (৳)': value, 'Appreciation (৳)': value - invested }, summary: `${active.length} active lots across ${new Set(active.map((v) => v.property.id)).size} properties. Invested ${money(invested)}, current value ${money(value)} (${invested ? (((value - invested) / invested) * 100).toFixed(1) : '0.0'}% unrealised).` };
    }
    case 'trade_history': {
      const orders = Object.values(s.orders).filter((o) => (!userId || o.userId === userId) && o.status !== 'cart' && inRange(o.createdAt, periodFrom, periodTo)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const rows = orders.flatMap((o) => o.lines.map((l) => ({ Date: o.createdAt.slice(0, 10), Order: o.id, Side: o.side === 'buy' ? 'Buy' : 'Sell-back', Property: s.properties[l.propertyId]?.name ?? l.propertyId, Shares: l.shares, 'Unit price (৳)': l.unitPrice, 'Fees (৳)': o.side === 'buy' ? o.fees : 0, 'Penalty (৳)': l.penaltyAmount ?? 0, 'Total (৳)': o.total, Status: o.status, Payment: o.paymentId ? (s.payments[o.paymentId]?.method ?? '') : '' })));
      return { ...base, columns: Object.keys(rows[0] ?? { Date: '' }), rows, summary: `${orders.filter((o) => o.side === 'buy').length} buys and ${orders.filter((o) => o.side === 'sell').length} sell-backs between ${fmtDate(periodFrom)} and ${fmtDate(periodTo)}.` };
    }
    case 'tax_summary': {
      const sells = Object.values(s.orders).filter((o) => (!userId || o.userId === userId) && o.side === 'sell' && o.status === 'confirmed' && inRange(o.updatedAt, periodFrom, periodTo));
      const rows = sells.flatMap((o) => o.lines.map((l) => {
        const lot = l.lotId ? s.lots[l.lotId] : undefined;
        const cost = (lot?.unitPrice ?? l.unitPrice) * l.shares;
        const proceeds = l.unitPrice * l.shares - (l.penaltyAmount ?? 0);
        return { 'Sale date': o.updatedAt.slice(0, 10), Property: s.properties[l.propertyId]?.name ?? l.propertyId, Shares: l.shares, 'Acquired': lot?.purchasedAt.slice(0, 10) ?? '', 'Cost (৳)': cost, 'Gross (৳)': l.unitPrice * l.shares, 'Penalty (৳)': l.penaltyAmount ?? 0, 'Net proceeds (৳)': proceeds, 'Gain (৳)': proceeds - cost, 'Holding days': lot ? Math.floor((new Date(o.updatedAt).getTime() - new Date(lot.purchasedAt).getTime()) / 86_400_000) : '' };
      }));
      const gain = rows.reduce((a, r) => a + Number(r['Gain (৳)']), 0);
      const bonuses = Object.values(s.referrals).filter((r) => r.inviterId === userId && (r.status === 'paid') && r.firstPurchaseOrderId && inRange(s.orders[r.firstPurchaseOrderId]?.updatedAt ?? '1970-01-01', periodFrom, periodTo)).reduce((a, r) => a + (r.bonusInviter ?? 0), 0);
      return { ...base, columns: Object.keys(rows[0] ?? { 'Sale date': '' }), rows, totals: { 'Sale date': 'Total', 'Gain (৳)': gain }, summary: `Realised gain ${money(gain)} from ${rows.length} sale${rows.length === 1 ? '' : 's'}; affiliate bonuses received ${money(bonuses)}. This summary is for your tax adviser and is not tax advice.` };
    }
    case 'appreciation': {
      const views = userId ? selectLotViews(s, userId, periodTo) : [];
      const byProp = new Map<string, { name: string; shares: number; invested: number; value: number; first: string }>();
      for (const v of views) {
        const b = byProp.get(v.property.id) ?? { name: v.property.name, shares: 0, invested: 0, value: 0, first: v.lot.purchasedAt };
        b.shares += v.lot.shares; b.invested += v.invested; b.value += v.value; if (v.lot.purchasedAt < b.first) b.first = v.lot.purchasedAt;
        byProp.set(v.property.id, b);
      }
      const rows = Array.from(byProp.entries()).map(([pid, b]) => {
        const hist = s.priceHistory[pid] ?? [];
        const p90 = hist[0]?.sell ?? s.properties[pid].sharePrice;
        return { Property: b.name, Shares: b.shares, 'Invested (৳)': b.invested, 'Value (৳)': b.value, 'Appreciation (৳)': b.value - b.invested, 'Appreciation %': b.invested ? Number((((b.value - b.invested) / b.invested) * 100).toFixed(2)) : 0, 'Price 90 days ago (৳)': p90, 'Price today (৳)': s.properties[pid].sharePrice, '90-day price change %': p90 ? Number((((s.properties[pid].sharePrice - p90) / p90) * 100).toFixed(2)) : 0, 'Held since': b.first.slice(0, 10) };
      });
      const invested = rows.reduce((a, r) => a + Number(r['Invested (৳)']), 0);
      const value = rows.reduce((a, r) => a + Number(r['Value (৳)']), 0);
      return { ...base, columns: Object.keys(rows[0] ?? { Property: '' }), rows, totals: { Property: 'Total', 'Invested (৳)': invested, 'Value (৳)': value, 'Appreciation (৳)': value - invested }, summary: `Unrealised appreciation ${money(value - invested)} (${invested ? (((value - invested) / invested) * 100).toFixed(1) : '0.0'}%). Values use the management buy-back price and are not a guarantee of future returns.` };
    }
    case 'owner_statement': {
      const units = userId ? selectOwnedUnits(s, userId) : [];
      const rows = units.flatMap((u) => u.serviceCharges.filter((c) => inRange(c.dueAt, periodFrom, periodTo) || !c.paidAt).map((c) => ({ Unit: u.unitLabel, Period: c.period, 'Amount (৳)': c.amount, Due: c.dueAt.slice(0, 10), Paid: c.paidAt ? c.paidAt.slice(0, 10) : 'Outstanding', 'Open maintenance': u.maintenanceRequests.filter((m) => m.status !== 'closed').length })));
      const outstanding = rows.filter((r) => r.Paid === 'Outstanding').reduce((a, r) => a + Number(r['Amount (৳)']), 0);
      return { ...base, columns: Object.keys(rows[0] ?? { Unit: '' }), rows, totals: { Unit: 'Outstanding', 'Amount (৳)': outstanding }, summary: `${units.length} unit${units.length === 1 ? '' : 's'}; service charges outstanding ${money(outstanding)}.` };
    }
    case 'admin_monthly': {
      const k = selectAdminKpis(s, new Date(periodTo));
      const orders = Object.values(s.orders).filter((o) => o.status === 'confirmed' && inRange(o.updatedAt, periodFrom, periodTo));
      const rows = Object.values(s.properties).map((p) => {
        const buys = orders.filter((o) => o.side === 'buy' && o.lines[0].propertyId === p.id);
        const sells = orders.filter((o) => o.side === 'sell' && o.lines[0].propertyId === p.id);
        return { Property: p.name, 'Share price (৳)': p.sharePrice, 'Subscribed %': Number((((p.totalShares - p.sharesAvailable) / p.totalShares) * 100).toFixed(1)), 'Buys': buys.length, 'Buy value (৳)': buys.reduce((a, o) => a + o.total, 0), 'Sell-backs': sells.length, 'Sell-back value (৳)': sells.reduce((a, o) => a + o.total, 0), 'Progress %': Math.round(p.milestones.reduce((a, m) => a + (m.weightPct * m.progressPct) / 100, 0)) };
      });
      const payments = Object.values(s.payments).filter((p) => inRange(p.submittedAt, periodFrom, periodTo));
      const byMethod = payments.reduce<Record<string, number>>((acc, p) => { acc[p.method] = (acc[p.method] ?? 0) + 1; return acc; }, {});
      const newUsers = Object.values(s.users).filter((u) => inRange(u.createdAt, periodFrom, periodTo)).length;
      return { ...base, columns: Object.keys(rows[0] ?? { Property: '' }), rows, totals: { Property: 'Platform', 'Buy value (৳)': rows.reduce((a, r) => a + Number(r['Buy value (৳)']), 0), 'Sell-back value (৳)': rows.reduce((a, r) => a + Number(r['Sell-back value (৳)']), 0) }, summary: `AUM ${money(k.aum, 'BDT', 'en', { short: true })} (${k.aumChangeWeekPct >= 0 ? '+' : ''}${k.aumChangeWeekPct.toFixed(1)}% week on week). ${newUsers} new registrations, ${k.approvedInvestors} approved investors, ${k.pendingKyc} KYC pending, ${k.pendingPayments} payments awaiting verification. Payments by method: ${Object.entries(byMethod).map(([m, n]) => `${m} ${n}`).join(', ')}.` };
    }
  }
}

function csvEscape(v: string | number): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(data: ReportData): string {
  const lines = [data.columns.map(csvEscape).join(',')];
  for (const r of data.rows) lines.push(data.columns.map((c) => csvEscape(r[c] ?? '')).join(','));
  if (data.totals) lines.push(data.columns.map((c) => csvEscape(data.totals![c] ?? '')).join(','));
  return `﻿${lines.join('\n')}`;
}

function esc(s: string | number): string {
  return String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
}

/** Printable HTML (print to PDF from the browser). */
export function toHtml(data: ReportData, meta: { forName?: string; generatedAt: string; reportId: string }): string {
  const numeric = (c: string) => data.rows.some((r) => typeof r[c] === 'number');
  const fmt = (c: string, v: string | number) => (typeof v === 'number' && /\(৳\)/.test(c) ? v.toLocaleString('en-IN') : esc(v));
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(data.title)}</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#173A43;margin:32px}h1{font-size:22px;margin:0 0 4px}.meta{color:#6b7c80;font-size:12px;margin-bottom:18px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border-bottom:1px solid #DCE5E6;padding:6px 8px;text-align:left}th{background:#F3F7F7}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:600}.summary{margin:18px 0;padding:12px;background:#FAFDFC;border:1px solid #DCE5E6;border-radius:8px;font-size:13px}.foot{margin-top:24px;font-size:11px;color:#6b7c80}@media print{body{margin:12mm}}</style></head><body>
<h1>Lakeside Pavilion — ${esc(data.title)}</h1>
<div class="meta">${meta.forName ? `Prepared for ${esc(meta.forName)} · ` : ''}Period ${esc(data.periodFrom.slice(0, 10))} to ${esc(data.periodTo.slice(0, 10))} · Generated ${esc(meta.generatedAt.slice(0, 16).replace('T', ' '))} · Ref ${esc(meta.reportId)}</div>
<div class="summary">${esc(data.summary)}</div>
<table><thead><tr>${data.columns.map((c) => `<th class="${numeric(c) ? 'n' : ''}">${esc(c)}</th>`).join('')}</tr></thead>
<tbody>${data.rows.map((r) => `<tr>${data.columns.map((c) => `<td class="${numeric(c) ? 'n' : ''}">${fmt(c, r[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>
${data.totals ? `<tfoot><tr>${data.columns.map((c) => `<td class="${numeric(c) ? 'n' : ''}">${fmt(c, data.totals![c] ?? '')}</td>`).join('')}</tr></tfoot>` : ''}</table>
<div class="foot">Values at management buy-back prices on the period end date. Projections are not guarantees. Lakeside Pavilion Ltd, Purbachal New Town, Dhaka.</div>
</body></html>`;
}

function blobUrl(content: string, type: string): string | undefined {
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined') return URL.createObjectURL(new Blob([content], { type }));
  } catch {
    /* not available (Node) */
  }
  return undefined;
}

export interface GenerateReportInput {
  kind: ReportKind;
  userId?: ID;
  periodFrom?: string;
  periodTo?: string;
  format?: 'pdf' | 'csv';
  /** Staff generating on behalf of a user / admin report. */
  actorId?: ID;
  /** Deliver email + SMS notifications (default true when userId set). */
  deliver?: boolean;
  /** Optional AI-drafted summary to store on the report. */
  summary?: string;
}

export interface GeneratedReport {
  report: Report;
  data: ReportData;
  csv: string;
  html: string;
  csvUrl?: string;
  htmlUrl?: string;
}

/** Generate a report: data + CSV + printable HTML, persist the Report, notify by email and SMS. */
export function generateReport(input: GenerateReportInput): Result<GeneratedReport> {
  return runTx(
    'report.generate',
    (tx: Tx) => {
      const isAdminKind = input.kind === 'admin_monthly';
      if (isAdminKind) requireStaff(tx, input.actorId, 'reports.generate');
      else if (!input.userId) tx.fail('INVALID', 'userId is required for investor reports.');
      else if (input.actorId && input.actorId !== input.userId) requireStaff(tx, input.actorId, 'reports.generate');
      const periodTo = input.periodTo ?? tx.now;
      const periodFrom = input.periodFrom ?? new Date(new Date(periodTo).getTime() - (input.kind === 'tax_summary' ? 365 : 90) * 86_400_000).toISOString();
      const data = buildReportData(tx.s, input.kind, isAdminKind ? undefined : input.userId, periodFrom, periodTo);
      const id = tx.id('rpt');
      const user = input.userId ? tx.s.users[input.userId] : undefined;
      const csv = toCsv(data);
      const html = toHtml(data, { forName: user?.name, generatedAt: tx.now, reportId: id });
      const format = input.format ?? 'pdf';
      const csvUrl = blobUrl(csv, 'text/csv;charset=utf-8');
      const htmlUrl = blobUrl(html, 'text/html;charset=utf-8');
      const deliver = input.deliver ?? !!user;
      const report: Report = { id, userId: isAdminKind ? undefined : input.userId, kind: input.kind, periodFrom, periodTo, generatedAt: tx.now, format, url: format === 'csv' ? csvUrl : htmlUrl, deliveredEmail: false, deliveredSms: false, summary: input.summary ?? data.summary };
      if (deliver && user) {
        const logs = notify(tx, user.id, 'report_ready', { reportName: data.title.toLowerCase(), period: `${fmtDate(periodFrom)} to ${fmtDate(periodTo)}` }, { reportId: id });
        report.deliveredEmail = logs.some((l) => l.channel === 'email');
        report.deliveredSms = logs.some((l) => l.channel === 'sms');
      }
      tx.put('reports', report);
      if (input.actorId && tx.s.staff[input.actorId]) audit.log(tx, { actorId: input.actorId, action: 'report.generate', targetType: 'report', targetId: id, after: { kind: input.kind, userId: input.userId, format } });
      return { report, data, csv, html, csvUrl, htmlUrl };
    },
    { actorId: input.actorId, targetId: input.userId },
  );
}

export function deleteReport(byId: ID, reportId: ID): Result<void> {
  return runTx(
    'report.delete',
    (tx: Tx) => {
      const r = tx.s.reports[reportId];
      if (!r) tx.fail('NOT_FOUND', 'Report not found.');
      if (r.userId !== byId) requireStaff(tx, byId, 'reports.generate');
      if (r.url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(r.url); } catch { /* ignore */ }
      }
      tx.del('reports', reportId);
    },
    { targetId: reportId },
  );
}

/** Re-create blob URLs for a stored report after reload (blob URLs do not survive). */
export function materialiseReport(reportId: ID): Result<GeneratedReport> {
  return runTx(
    'report.materialise',
    (tx: Tx) => {
      const r = tx.s.reports[reportId];
      if (!r) tx.fail('NOT_FOUND', 'Report not found.');
      const data = buildReportData(tx.s, r.kind, r.userId, r.periodFrom, r.periodTo);
      const csv = toCsv(data);
      const html = toHtml(data, { forName: r.userId ? tx.s.users[r.userId]?.name : undefined, generatedAt: r.generatedAt, reportId: r.id });
      const csvUrl = blobUrl(csv, 'text/csv;charset=utf-8');
      const htmlUrl = blobUrl(html, 'text/html;charset=utf-8');
      const report = tx.patch('reports', reportId, { url: r.format === 'csv' ? csvUrl : htmlUrl });
      return { report, data, csv, html, csvUrl, htmlUrl };
    },
    { targetId: reportId },
  );
}
