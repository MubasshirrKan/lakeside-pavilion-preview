// Admin context pack: platform aggregates for the management console assistant.

import type { Lang } from '@/data/types';
import { adminKpis, allProperties, leadFunnel, settings } from '../dataBridge';
import { howItWorks, propertyTable } from './public';

const BDT = (n: number) => `৳${Math.round(n).toLocaleString('en-IN')}`;

export function platformBrief(): string {
  const k = adminKpis();
  const f = leadFunnel();
  const st = settings();
  if (!k) return 'PLATFORM: aggregates not available yet (data loading). Use get_platform_kpis when asked.';
  return [
    `PLATFORM SNAPSHOT (${new Date().toISOString().slice(0, 10)})`,
    `- AUM (active lots at buy-back prices): ${BDT(k.aum)}; week change ${k.aumChangeWeekPct >= 0 ? '+' : ''}${k.aumChangeWeekPct.toFixed(1)}%.`,
    `- Accounts: ${k.investors} total, ${k.approvedInvestors} KYC-approved, ${k.nrbInvestors} NRB, ${k.owners} unit owners.`,
    `- Queues: ${k.pendingRegistrations} registrations, ${k.pendingKyc} KYC reviews, ${k.pendingPayments} payments awaiting verification (${BDT(k.pendingPaymentsAmount)}), ${k.pendingSellBacks} sell-back requests, ${k.openTickets} open tickets, ${k.openLeads} new leads.`,
    `- Today: ${k.todayBuys.count} buys (${k.todayBuys.shares} shares, ${BDT(k.todayBuys.amount)}), ${k.todaySells.count} sells (${k.todaySells.shares} shares, ${BDT(k.todaySells.amount)}). Inventory available ${k.sharesAvailablePct.toFixed(1)}% of all shares.`,
    k.alerts.length ? `- Alerts: ${k.alerts.map((a) => `[${a.severity}] ${a.text}`).join('; ')}.` : '- Alerts: none.',
    f ? `- Lead funnel: ${f.total} leads, ${f.conversionPct}% invested; by stage ${Object.entries(f.byStage).map(([s, n]) => `${s} ${n}`).join(', ')}; by source ${Object.entries(f.bySource).filter(([, n]) => n > 0).map(([s, n]) => `${s} ${n}`).join(', ')}.` : '',
    `- Controls: maker-checker threshold ${BDT(st.makerCheckerThreshold)}, order fee ${st.orderFeePct}%, cash report threshold ${BDT(st.cashReportThreshold)}, USD rate ${st.usdRate}.`,
    'Use get_platform_kpis, get_kyc_queue, get_payment_queue, get_lead_funnel, financial_analysis and draft_report for detail. Figures from tools are authoritative; cite the period and currency when drafting reports. Staff names may be used; investor personal data beyond name and status must not be repeated.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildAdminPack(lang: Lang): string {
  return [
    `DATE: ${new Date().toISOString().slice(0, 10)} (Asia/Dhaka). Console language: ${lang === 'bn' ? 'Bangla' : 'English'}.`,
    platformBrief(),
    '',
    propertyTable(allProperties()),
    '',
    howItWorks(),
  ].join('\n');
}
