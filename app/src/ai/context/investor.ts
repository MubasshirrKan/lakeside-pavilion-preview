// Investor context pack: public pack + the signed-in user's own portfolio
// summary. Never includes other investors' data.

import type { Lang } from '@/data/types';
import { portfolioSummary } from '../dataBridge';
import { buildPublicPack } from './public';

const BDT = (n: number) => `৳${Math.round(n).toLocaleString('en-IN')}`;

export function portfolioBrief(userId: string): string {
  const p = portfolioSummary(userId);
  if (!p) return 'SIGNED-IN USER: portfolio not available yet (data still loading). Use get_portfolio when asked.';
  const lots = p.lots
    .slice(0, 12)
    .map(
      (l) =>
        `  - ${l.property}: ${l.shares} shares @ ${BDT(l.unitPrice)} bought ${l.purchasedAt}, matures ${l.maturesAt} (${l.daysToMaturity} days), state ${l.state}${l.penaltyPct ? ` (early-exit penalty today ${l.penaltyPct}%)` : ''}, value ${BDT(l.value)}`,
    )
    .join('\n');
  return [
    `SIGNED-IN USER (own data only): ${p.name}; KYC ${p.kycStatus} (level ${p.kycLevel}); ${p.canTrade ? 'cleared to trade' : 'NOT yet cleared to trade'}.`,
    `- Portfolio value ${BDT(p.value)} at buy-back prices; invested ${BDT(p.invested)}; unrealised ${p.unrealised >= 0 ? '+' : ''}${BDT(p.unrealised)} (${p.unrealisedPct}%); realised ${BDT(p.realised)}.`,
    `- Change: day ${fmtPct(p.change.day?.pct)}, week ${fmtPct(p.change.week?.pct)}, month ${fmtPct(p.change.month?.pct)}.`,
    `- Lots: ${p.counts.locked} locked, ${p.counts.penalty} in penalty band, ${p.counts.free} free to sell, ${p.counts.pendingSale} pending sale.${p.nextMaturity ? ` Next maturity: ${p.nextMaturity.property} on ${p.nextMaturity.maturesAt} (${p.nextMaturity.days} days).` : ''}`,
    `- By property: ${p.byProperty.map((b) => `${b.property} ${b.shares} shares, ${BDT(b.value)} (${b.weightPct}% of portfolio, ${b.appreciationPct >= 0 ? '+' : ''}${b.appreciationPct}%)`).join('; ') || 'none yet'}.`,
    p.lots.length ? `- Lot detail (first ${Math.min(12, p.lots.length)} of ${p.lots.length}):\n${lots}` : '- No active lots yet.',
    `- Pending orders: ${p.pendingOrders.length ? p.pendingOrders.map((o) => `${o.side} ${BDT(o.total)} (${o.status}, ${o.createdAt})`).join('; ') : 'none'}.`,
    `- Payments awaiting verification: ${p.pendingPayments.length ? p.pendingPayments.map((x) => `${BDT(x.amount)} via ${x.method} (${x.submittedAt})`).join('; ') : 'none'}.`,
    p.purchases.length ? `- Whole-unit purchases: ${p.purchases.map((x) => `${x.unit} (${x.status}, ${x.stepsDone}/${x.stepsTotal} steps, paid ${BDT(x.paidToDate)} of ${BDT(x.price)})`).join('; ')}.` : '',
    p.ownedUnits.length ? `- Owned units: ${p.ownedUnits.map((u) => `${u.unit} (handover ${u.handoverStatus}, ${u.openMaintenance} open maintenance, ${u.unpaidServiceCharges} unpaid service charges)`).join('; ')}.` : '',
    p.referralCode ? `- Referral code: ${p.referralCode}.` : '',
    'When the user asks for detail, charts or figures beyond this brief, call get_portfolio or get_price_history rather than estimating. Values are at buy-back prices; the "mark" value at sell price is indicative only.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildInvestorPack(lang: Lang, userId: string | undefined): string {
  return [buildPublicPack(lang), '', userId ? portfolioBrief(userId) : 'SIGNED-IN USER: unknown (session not resolved). Answer public questions only.'].join('\n');
}

function fmtPct(n: number | undefined): string {
  if (n === undefined || Number.isNaN(n)) return 'n/a';
  return `${n >= 0 ? '+' : ''}${n}%`;
}
