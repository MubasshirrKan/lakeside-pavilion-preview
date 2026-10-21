// Typed selectors over PlatformState (pure) plus thin React hooks.
// Pure functions take the state first so they work in actions, the engine and
// scripts; hooks wrap them with useMemo on the store version.

import { useMemo } from 'react';
import { DAY_MS, DEFAULT_SETTINGS, currentAffiliateRules, currentShareRules, affiliateTier, nextAffiliateTier, lotStateOn, penaltyForSale, settingsOf, type LotMaturityState, type LotStateInfo } from './rules.ts';
import { useStore } from './store.ts';
import { deriveUnitsForProperty } from './units.ts';
import type {
  ID,
  ISODate,
  KycDocument,
  Lead,
  LeadSource,
  LeadStage,
  Lot,
  Money,
  Notice,
  NotificationLog,
  Order,
  OwnedUnit,
  Payment,
  PermanentPurchase,
  PlatformSettings,
  PlatformState,
  Post,
  PricePoint,
  Property,
  Referral,
  Unit,
  User,
} from './types.ts';

// ---------- settings ----------

/**
 * Platform settings with defaults filled for fields added after a snapshot was
 * saved (paymentChannels, office). Prefer this over settingsOf() in UI code.
 */
export function selectSettings(s: Pick<PlatformState, 'settings'>): Required<Pick<PlatformSettings, 'paymentChannels' | 'office'>> & PlatformSettings {
  const base = settingsOf(s);
  const pcDefault = DEFAULT_SETTINGS.paymentChannels!;
  const pc = base.paymentChannels;
  return {
    ...base,
    paymentChannels: pc
      ? { ...pcDefault, ...pc, bank: { ...pcDefault.bank, ...pc.bank }, bankRails: { ...pcDefault.bankRails, ...pc.bankRails }, etaHours: { ...pcDefault.etaHours, ...pc.etaHours } }
      : pcDefault,
    office: base.office ? { ...DEFAULT_SETTINGS.office!, ...base.office, hours: { ...DEFAULT_SETTINGS.office!.hours, ...base.office.hours } } : DEFAULT_SETTINGS.office!,
  };
}

// ---------- properties & prices ----------

export function selectProperties(s: PlatformState): Property[] {
  return Object.values(s.properties).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name));
}

export function selectProperty(s: PlatformState, idOrSlug: ID): Property | undefined {
  return s.properties[idOrSlug] ?? Object.values(s.properties).find((p) => p.slug === idOrSlug);
}

export function selectPriceSeries(s: PlatformState, propertyId: ID, days?: number): PricePoint[] {
  const series = s.priceHistory[propertyId] ?? [];
  if (!days) return series;
  const cutoff = Date.now() - days * DAY_MS;
  return series.filter((p) => new Date(p.date).getTime() >= cutoff);
}

export type ChangePeriod = 'day' | 'week' | 'month' | 'all';

export interface PriceChange {
  from: Money;
  to: Money;
  abs: Money;
  pct: number;
}

export function selectPriceChange(s: PlatformState, propertyId: ID, period: ChangePeriod = 'day'): PriceChange {
  const series = s.priceHistory[propertyId] ?? [];
  const to = s.properties[propertyId]?.sharePrice ?? series[series.length - 1]?.sell ?? 0;
  const back = period === 'day' ? 1 : period === 'week' ? 7 : period === 'month' ? 30 : series.length - 1;
  const idx = Math.max(0, series.length - 1 - back);
  const from = series[idx]?.sell ?? to;
  const abs = to - from;
  return { from, to, abs, pct: from ? (abs / from) * 100 : 0 };
}

/** Sell price of a property on a given date (nearest earlier point; falls back to current). */
export function priceOnDate(s: PlatformState, propertyId: ID, iso: ISODate): Money {
  const series = s.priceHistory[propertyId] ?? [];
  const t = new Date(iso).getTime();
  let price = series[0]?.sell ?? s.properties[propertyId]?.sharePrice ?? 0;
  for (const p of series) {
    if (new Date(p.date).getTime() <= t) price = p.sell;
    else break;
  }
  return price;
}

/** Overall construction progress (weighted milestones), 0-100. */
export function selectProgress(p: Property): number {
  const total = p.milestones.reduce((a, m) => a + m.weightPct, 0) || 100;
  return Math.round(p.milestones.reduce((a, m) => a + (m.weightPct * m.progressPct) / 100, 0) / (total / 100));
}

// ---------- lots & portfolio ----------

export interface LotView {
  lot: Lot;
  property: Property;
  info: LotStateInfo;
  state: LotMaturityState;
  invested: Money;
  /** Current value at the management buy-back price. */
  value: Money;
  /** Value at the management sell price (indicative). */
  markValue: Money;
  appreciation: Money;
  appreciationPct: number;
  penaltyPct: number;
  penaltyAmount: Money;
  /** Net proceeds if sold today (0 when locked). */
  netIfSold: Money;
}

export function selectLotViews(s: PlatformState, userId: ID, on: ISODate = new Date().toISOString(), includeSold = false): LotView[] {
  const rules = currentShareRules(s);
  const out: LotView[] = [];
  for (const lot of Object.values(s.lots)) {
    if (lot.userId !== userId) continue;
    if (!includeSold && lot.status === 'sold') continue;
    const property = s.properties[lot.propertyId];
    if (!property) continue;
    const info = lotStateOn(lot, on, rules);
    const preview = penaltyForSale(lot, property.buyBackPrice, on, rules);
    const invested = lot.shares * lot.unitPrice;
    const value = lot.shares * property.buyBackPrice;
    out.push({
      lot,
      property,
      info,
      state: info.state,
      invested,
      value,
      markValue: lot.shares * property.sharePrice,
      appreciation: value - invested,
      appreciationPct: invested ? ((value - invested) / invested) * 100 : 0,
      penaltyPct: preview.penaltyPct,
      penaltyAmount: preview.penaltyAmount,
      netIfSold: preview.allowed ? preview.net : 0,
    });
  }
  return out.sort((a, b) => a.lot.purchasedAt.localeCompare(b.lot.purchasedAt));
}

export interface PortfolioByProperty {
  propertyId: ID;
  property: Property;
  shares: number;
  invested: Money;
  value: Money;
  appreciation: Money;
  appreciationPct: number;
  weightPct: number;
  lots: LotView[];
}

export interface Portfolio {
  userId: ID;
  value: Money;
  invested: Money;
  unrealised: Money;
  unrealisedPct: number;
  realised: Money;
  byProperty: PortfolioByProperty[];
  lots: LotView[];
  counts: { locked: number; penalty: number; free: number; pendingSale: number };
  nextMaturity?: { lot: Lot; property: Property; maturesAt: ISODate; days: number };
  change: Record<ChangePeriod, { abs: Money; pct: number }>;
  pendingOrders: Order[];
}

/** Value of a user's active lots on a given date using historical prices (for change panels / rank deltas). */
export function portfolioValueOn(s: PlatformState, userId: ID, iso: ISODate): Money {
  const t = new Date(iso).getTime();
  let v = 0;
  for (const lot of Object.values(s.lots)) {
    if (lot.userId !== userId || lot.status === 'sold') continue;
    if (new Date(lot.purchasedAt).getTime() > t) continue;
    const spec = s.properties[lot.propertyId];
    if (!spec) continue;
    const sell = priceOnDate(s, lot.propertyId, iso);
    const spread = spec.sharePrice ? spec.buyBackPrice / spec.sharePrice : 0.97;
    v += lot.shares * Math.round(sell * spread);
  }
  return v;
}

export function selectPortfolio(s: PlatformState, userId: ID, on: ISODate = new Date().toISOString()): Portfolio {
  const lots = selectLotViews(s, userId, on);
  const value = lots.reduce((a, l) => a + l.value, 0);
  const invested = lots.reduce((a, l) => a + l.invested, 0);
  const byMap = new Map<ID, PortfolioByProperty>();
  for (const l of lots) {
    let b = byMap.get(l.property.id);
    if (!b) {
      b = { propertyId: l.property.id, property: l.property, shares: 0, invested: 0, value: 0, appreciation: 0, appreciationPct: 0, weightPct: 0, lots: [] };
      byMap.set(l.property.id, b);
    }
    b.shares += l.lot.shares;
    b.invested += l.invested;
    b.value += l.value;
    b.lots.push(l);
  }
  const byProperty = Array.from(byMap.values()).map((b) => ({
    ...b,
    appreciation: b.value - b.invested,
    appreciationPct: b.invested ? ((b.value - b.invested) / b.invested) * 100 : 0,
    weightPct: value ? (b.value / value) * 100 : 0,
  })).sort((a, b) => b.value - a.value);

  const counts = { locked: 0, penalty: 0, free: 0, pendingSale: 0 };
  for (const l of lots) {
    if (l.lot.status === 'pending_sale') counts.pendingSale++;
    else counts[l.state]++;
  }
  const upcoming = lots.filter((l) => l.info.daysToMaturity > 0).sort((a, b) => a.info.daysToMaturity - b.info.daysToMaturity)[0];
  const realised = Object.values(s.orders)
    .filter((o) => o.userId === userId && o.side === 'sell' && o.status === 'confirmed')
    .reduce((a, o) => {
      const cost = o.lines.reduce((c, line) => c + (s.lots[line.lotId ?? '']?.unitPrice ?? line.unitPrice) * line.shares, 0);
      return a + (o.total - cost);
    }, 0);

  const change = {} as Portfolio['change'];
  for (const period of ['day', 'week', 'month', 'all'] as ChangePeriod[]) {
    const back = period === 'day' ? 1 : period === 'week' ? 7 : period === 'month' ? 30 : 0;
    const prev = period === 'all' ? invested : portfolioValueOn(s, userId, new Date(new Date(on).getTime() - back * DAY_MS).toISOString());
    const abs = value - prev;
    change[period] = { abs, pct: prev ? (abs / prev) * 100 : 0 };
  }

  return {
    userId,
    value,
    invested,
    unrealised: value - invested,
    unrealisedPct: invested ? ((value - invested) / invested) * 100 : 0,
    realised,
    byProperty,
    lots,
    counts,
    nextMaturity: upcoming ? { lot: upcoming.lot, property: upcoming.property, maturesAt: upcoming.info.maturesAt, days: upcoming.info.daysToMaturity } : undefined,
    change,
    pendingOrders: Object.values(s.orders).filter((o) => o.userId === userId && (o.status === 'pending_payment' || o.status === 'verifying')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

// ---------- orders, cart, payments ----------

export function selectOrders(s: PlatformState, userId: ID): Order[] {
  return Object.values(s.orders).filter((o) => o.userId === userId && o.status !== 'cart').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function selectCart(s: PlatformState, userId: ID): Order | undefined {
  return Object.values(s.orders).find((o) => o.userId === userId && o.status === 'cart');
}

export function selectPayments(s: PlatformState, userId: ID): Payment[] {
  return Object.values(s.payments).filter((p) => p.userId === userId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export function selectPendingPayments(s: PlatformState): Payment[] {
  return Object.values(s.payments).filter((p) => p.status === 'awaiting_verification').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

export function selectPendingSellBacks(s: PlatformState): Order[] {
  return Object.values(s.orders).filter((o) => o.side === 'sell' && o.status === 'verifying').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// ---------- users ----------

export function selectUser(s: PlatformState, id: ID): User | undefined {
  return s.users[id] ?? s.staff[id];
}

export function selectUserByPhone(s: PlatformState, phone: string): User | undefined {
  const norm = normalisePhone(phone);
  return Object.values(s.users).find((u) => u.phone === norm) ?? Object.values(s.staff).find((u) => u.phone === norm);
}

export function normalisePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('01')) return `+88${digits}`;
  return `+${digits}`;
}

export function selectKycQueue(s: PlatformState): User[] {
  return Object.values(s.users)
    .filter((u) => u.kyc.status === 'submitted' || u.kyc.status === 'under_review')
    .sort((a, b) => (a.kyc.submittedAt ?? a.createdAt).localeCompare(b.kyc.submittedAt ?? b.createdAt));
}

export function selectRegistrationQueue(s: PlatformState): User[] {
  return Object.values(s.users).filter((u) => u.registrationStatus === 'pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function selectInvestors(s: PlatformState): User[] {
  return Object.values(s.users);
}

/** Can the user trade right now (approved registration + approved KYC)? */
export function canTrade(u: User | undefined): boolean {
  return !!u && u.registrationStatus === 'approved' && u.kyc.status === 'approved';
}

// ---------- leaderboard (privacy preserving) ----------

export interface LeaderboardRow {
  rank: number;
  /** Previous-week rank, for the movement arrow; undefined when new. */
  previousRank?: number;
  delta: number; // positive = moved up
  name: string;
  avatarUrl?: string;
  userId: ID;
  isYou?: boolean;
}

export function selectLeaderboard(s: PlatformState, limit?: number, viewerId?: ID): LeaderboardRow[] {
  const settings = settingsOf(s);
  if (!settings.leaderboard.enabled) return [];
  const size = limit ?? settings.leaderboard.size;
  const hidden = new Set(settings.leaderboard.hiddenUserIds);
  const nowIso = new Date().toISOString();
  const weekAgo = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const valueNow = new Map<ID, number>();
  const valueThen = new Map<ID, number>();
  for (const lot of Object.values(s.lots)) {
    if (lot.status === 'sold') continue;
    const u = s.users[lot.userId];
    if (!u || u.leaderboardOptOut || hidden.has(u.id) || u.registrationStatus !== 'approved') continue;
    const p = s.properties[lot.propertyId];
    if (!p) continue;
    valueNow.set(lot.userId, (valueNow.get(lot.userId) ?? 0) + lot.shares * p.buyBackPrice);
    if (new Date(lot.purchasedAt).getTime() <= new Date(weekAgo).getTime()) {
      valueThen.set(lot.userId, (valueThen.get(lot.userId) ?? 0) + lot.shares * Math.round(priceOnDate(s, lot.propertyId, weekAgo) * (p.buyBackPrice / p.sharePrice)));
    }
  }
  void nowIso;
  const rankOf = (m: Map<ID, number>) => Array.from(m.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
  const nowRank = rankOf(valueNow);
  const thenRank = new Map(rankOf(valueThen).map((id, i) => [id, i + 1]));
  return nowRank.slice(0, size).map((userId, i) => {
    const u = s.users[userId];
    const previousRank = thenRank.get(userId);
    return {
      rank: i + 1,
      previousRank,
      delta: previousRank ? previousRank - (i + 1) : 0,
      name: u.name,
      avatarUrl: u.avatarUrl,
      userId,
      isYou: viewerId === userId,
    };
  });
}

/** The viewer's own rank even if outside the top N (for "You are #123"). */
export function selectOwnRank(s: PlatformState, userId: ID): number | undefined {
  const all = selectLeaderboard(s, Number.MAX_SAFE_INTEGER, userId);
  return all.find((r) => r.userId === userId)?.rank;
}

// ---------- admin KPIs ----------

export interface AdminAlert {
  kind: 'payments' | 'kyc' | 'registrations' | 'sellbacks' | 'maker_checker' | 'fraud' | 'tickets' | 'frozen' | 'cash_report' | 'paperwork';
  severity: 'info' | 'warning' | 'critical';
  text: string;
  count?: number;
  href?: string;
}

export interface AdminKpis {
  aum: Money;
  aumChangeWeekPct: number;
  investors: number;
  approvedInvestors: number;
  nrbInvestors: number;
  owners: number;
  pendingKyc: number;
  pendingRegistrations: number;
  pendingPayments: number;
  pendingPaymentsAmount: Money;
  pendingSellBacks: number;
  todayBuys: { count: number; shares: number; amount: Money };
  todaySells: { count: number; shares: number; amount: Money };
  sharesAvailablePct: number;
  openTickets: number;
  openLeads: number;
  alerts: AdminAlert[];
}

export function selectAdminKpis(s: PlatformState, on: Date = new Date()): AdminKpis {
  const settings = settingsOf(s);
  const dayStart = new Date(on);
  dayStart.setHours(0, 0, 0, 0);
  const dayStartMs = dayStart.getTime();
  let aum = 0;
  let aumThen = 0;
  const weekAgo = new Date(on.getTime() - 7 * DAY_MS).toISOString();
  for (const lot of Object.values(s.lots)) {
    if (lot.status === 'sold') continue;
    const p = s.properties[lot.propertyId];
    if (!p) continue;
    aum += lot.shares * p.buyBackPrice;
    if (new Date(lot.purchasedAt).getTime() <= new Date(weekAgo).getTime()) aumThen += lot.shares * Math.round(priceOnDate(s, lot.propertyId, weekAgo) * (p.buyBackPrice / p.sharePrice));
  }
  const users = Object.values(s.users);
  const pending = selectPendingPayments(s);
  const sells = selectPendingSellBacks(s);
  const todayBuys = { count: 0, shares: 0, amount: 0 };
  const todaySells = { count: 0, shares: 0, amount: 0 };
  for (const o of Object.values(s.orders)) {
    if (o.status !== 'confirmed' || new Date(o.updatedAt).getTime() < dayStartMs) continue;
    const bucket = o.side === 'buy' ? todayBuys : todaySells;
    bucket.count++;
    bucket.shares += o.lines.reduce((a, l) => a + l.shares, 0);
    bucket.amount += o.total;
  }
  const props = Object.values(s.properties);
  const totalShares = props.reduce((a, p) => a + p.totalShares, 0);
  const available = props.reduce((a, p) => a + p.sharesAvailable, 0);
  const openTickets = Object.values(s.tickets).filter((t) => t.status !== 'closed').length;
  const openLeads = Object.values(s.leads).filter((l) => l.stage === 'new').length;
  const pendingKyc = selectKycQueue(s).length;
  const pendingRegistrations = selectRegistrationQueue(s).length;
  const makerChecker = pending.filter((p) => p.amount >= settings.makerCheckerThreshold).length;
  const flagged = Object.values(s.referrals).filter((r) => r.status === 'flagged').length;
  const frozen = props.filter((p) => p.tradingFrozen).length;
  const cashFlag = pending.filter((p) => p.method === 'cash_office' && p.amount >= settings.cashReportThreshold).length;
  const overdueSteps = Object.values(s.purchases).reduce((a, pp) => a + pp.steps.filter((st) => st.dueAt && st.status !== 'done' && new Date(st.dueAt).getTime() < on.getTime()).length, 0);
  const slaBreach = pending.filter((p) => on.getTime() - new Date(p.submittedAt).getTime() > 24 * 3_600_000).length;

  const alerts: AdminAlert[] = [];
  if (slaBreach) alerts.push({ kind: 'payments', severity: 'critical', count: slaBreach, text: `${slaBreach} payment${slaBreach > 1 ? 's' : ''} waiting more than 24 hours for verification`, href: '/admin/payments' });
  else if (pending.length) alerts.push({ kind: 'payments', severity: 'info', count: pending.length, text: `${pending.length} payments awaiting verification`, href: '/admin/payments' });
  if (makerChecker) alerts.push({ kind: 'maker_checker', severity: 'warning', count: makerChecker, text: `${makerChecker} payment${makerChecker > 1 ? 's' : ''} above the maker-checker threshold need a second approver`, href: '/admin/payments' });
  if (pendingKyc) alerts.push({ kind: 'kyc', severity: pendingKyc > 40 ? 'warning' : 'info', count: pendingKyc, text: `${pendingKyc} KYC submissions in review queue`, href: '/admin/kyc' });
  if (pendingRegistrations) alerts.push({ kind: 'registrations', severity: 'info', count: pendingRegistrations, text: `${pendingRegistrations} registrations awaiting approval`, href: '/admin/registrations' });
  if (sells.length) alerts.push({ kind: 'sellbacks', severity: 'info', count: sells.length, text: `${sells.length} sell-back requests to approve`, href: '/admin/trades' });
  if (flagged) alerts.push({ kind: 'fraud', severity: 'warning', count: flagged, text: `${flagged} referrals flagged for review`, href: '/admin/affiliate' });
  if (frozen) alerts.push({ kind: 'frozen', severity: 'warning', count: frozen, text: `Trading frozen on ${frozen} propert${frozen > 1 ? 'ies' : 'y'}`, href: '/admin/pricing' });
  if (cashFlag) alerts.push({ kind: 'cash_report', severity: 'critical', count: cashFlag, text: `${cashFlag} cash payment${cashFlag > 1 ? 's' : ''} at or above the reporting threshold`, href: '/admin/payments' });
  if (overdueSteps) alerts.push({ kind: 'paperwork', severity: 'warning', count: overdueSteps, text: `${overdueSteps} paperwork steps overdue`, href: '/admin/paperwork' });
  if (openTickets > 10) alerts.push({ kind: 'tickets', severity: 'info', count: openTickets, text: `${openTickets} support tickets open`, href: '/admin/settings' });

  return {
    aum,
    aumChangeWeekPct: aumThen ? ((aum - aumThen) / aumThen) * 100 : 0,
    investors: users.length,
    approvedInvestors: users.filter((u) => u.kyc.status === 'approved').length,
    nrbInvestors: users.filter((u) => u.isNrb).length,
    owners: users.filter((u) => u.role === 'owner').length,
    pendingKyc,
    pendingRegistrations,
    pendingPayments: pending.length,
    pendingPaymentsAmount: pending.reduce((a, p) => a + p.amount, 0),
    pendingSellBacks: sells.length,
    todayBuys,
    todaySells,
    sharesAvailablePct: totalShares ? (available / totalShares) * 100 : 0,
    openTickets,
    openLeads,
    alerts,
  };
}

// ---------- leads funnel ----------

export interface LeadFunnel {
  byStage: Record<LeadStage, number>;
  bySource: Record<LeadSource, number>;
  byUtmSource: Record<string, number>;
  total: number;
  conversionPct: number; // invested / total
  recent: Lead[];
}

export function selectLeadFunnel(s: PlatformState): LeadFunnel {
  const byStage: Record<LeadStage, number> = { new: 0, contacted: 0, qualified: 0, registered: 0, invested: 0, lost: 0 };
  const bySource: Record<LeadSource, number> = { listing: 0, chatbot: 0, voice: 0, landing_form: 0, brochure: 0, callback: 0, whatsapp: 0, manual: 0 };
  const byUtmSource: Record<string, number> = {};
  const leads = Object.values(s.leads);
  for (const l of leads) {
    byStage[l.stage]++;
    bySource[l.source]++;
    const key = l.utm?.source ?? 'direct';
    byUtmSource[key] = (byUtmSource[key] ?? 0) + 1;
  }
  return {
    byStage,
    bySource,
    byUtmSource,
    total: leads.length,
    conversionPct: leads.length ? (byStage.invested / leads.length) * 100 : 0,
    recent: leads.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
  };
}

// ---------- notifications ----------

export function selectNotifications(s: PlatformState, userId: ID, channel?: NotificationLog['channel']): NotificationLog[] {
  return s.notifications.filter((n) => n.userId === userId && (!channel || n.channel === channel));
}

export function selectUnreadCount(s: PlatformState, userId: ID): number {
  return s.notifications.reduce((a, n) => a + (n.userId === userId && n.channel === 'in_app' && !n.read ? 1 : 0), 0);
}

// ---------- affiliate ----------

export interface ReferralTree {
  code: string;
  link: string;
  invitees: { user: User; referral: Referral }[];
  qualified: number;
  earned: Money;
  pending: Money;
  paid: Money;
  available: Money;
  /** Bonuses reversed by affiliate.clawbackReferral (already excluded from `earned`). */
  clawedBack: Money;
  tier: string;
  nextTier?: { name: string; remaining: number };
  payouts: PlatformState['payouts'][string][];
}

export function selectReferralTree(s: PlatformState, userId: ID): ReferralTree {
  const rules = currentAffiliateRules(s);
  const user = s.users[userId];
  const refs = Object.values(s.referrals).filter((r) => r.inviterId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const invitees = refs.map((referral) => ({ user: s.users[referral.inviteeId], referral })).filter((x) => !!x.user);
  const qualified = refs.filter((r) => r.status === 'qualified' || r.status === 'paid').length;
  const earned = refs.filter((r) => r.status === 'qualified' || r.status === 'paid').reduce((a, r) => a + (r.bonusInviter ?? 0), 0);
  // bonuses recorded on referrals still gated by KYC (purchase made, approval pending)
  const pending = refs.filter((r) => r.status === 'pending' && r.firstPurchaseOrderId).reduce((a, r) => a + (r.bonusInviter ?? 0), 0);
  const payouts = Object.values(s.payouts).filter((p) => p.userId === userId).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const paid = payouts.filter((p) => p.status === 'paid').reduce((a, p) => a + p.amount, 0);
  const reserved = payouts.filter((p) => p.status === 'requested' || p.status === 'batched').reduce((a, p) => a + p.amount, 0);
  const clawedBack = refs.filter((r) => r.status === 'clawed_back').reduce((a, r) => a + (r.clawbackAmount ?? r.bonusInviter ?? 0), 0);
  const tier = affiliateTier(qualified, rules);
  const next = nextAffiliateTier(qualified, rules);
  const origin = typeof location !== 'undefined' ? location.origin : 'https://lakesidepavilion.com.bd';
  return {
    code: user?.referralCode ?? '',
    link: `${origin}${import.meta.env.BASE_URL}register?ref=${user?.referralCode ?? ''}`,
    invitees,
    qualified,
    earned,
    pending,
    paid,
    available: Math.max(0, earned - paid - reserved),
    clawedBack,
    tier: tier.name,
    nextTier: next ? { name: next.name, remaining: next.minReferrals - qualified } : undefined,
    payouts,
  };
}

// ---------- owner, purchases, community ----------

export function selectOwnedUnits(s: PlatformState, userId: ID): OwnedUnit[] {
  return Object.values(s.ownedUnits).filter((u) => u.userId === userId);
}

/**
 * Unit inventory, optionally for one property. Snapshots without a `units`
 * collection get the deterministic plan derived from properties + purchases.
 */
export function selectUnits(s: PlatformState, propertyId?: ID): Unit[] {
  let list: Unit[];
  if (s.units) list = Object.values(s.units);
  else {
    const purchases = Object.values(s.purchases);
    list = Object.values(s.properties).flatMap((p) => deriveUnitsForProperty(p, purchases));
  }
  if (propertyId) list = list.filter((u) => u.propertyId === propertyId);
  return list.sort((a, b) => a.propertyId.localeCompare(b.propertyId) || (a.level ?? 0) - (b.level ?? 0) || a.label.localeCompare(b.label));
}

export function selectUnit(s: PlatformState, unitId: ID): Unit | undefined {
  return s.units?.[unitId] ?? selectUnits(s).find((u) => u.id === unitId);
}

// ---------- documents & pending actions (paperwork centre, owner vault) ----------

export type UserDocumentSource = 'purchase_upload' | 'purchase_required' | 'property' | 'allotment' | 'owner_unit';
export type UserDocumentStatus = 'pending' | 'accepted' | 'rejected' | 'available' | 'signed' | 'awaiting_signature';

export interface UserDocument {
  /** Stable id: up:<purchase>:<step>:<upload>, req:<purchase>:<step>:<name>, prop:<property>:<doc>, allot:<order>:<property>, unit:<unit>:<kind>. */
  id: string;
  title: string;
  source: UserDocumentSource;
  propertyId: ID;
  purchaseId?: ID;
  stepId?: ID;
  stepTitle?: string;
  stepTitleBn?: string;
  stepOrder?: number;
  orderId?: ID;
  ownedUnitId?: ID;
  at: ISODate;
  status: UserDocumentStatus;
  url?: string;
  fileName?: string;
  sizeKb?: number;
  note?: string;
  /** Requires a typed e-signature from the buyer. */
  signable: boolean;
  upload?: KycDocument;
  /** The e-signature record when signed. */
  signature?: KycDocument;
}

/** Steps whose documents the buyer signs (baina, saf-kabala, possession). */
export const SIGNABLE_STEP_ORDERS: ReadonlySet<number> = new Set([5, 7, 10]);

export function isSignatureRecord(d: Pick<KycDocument, 'note'>): boolean {
  return d.note === 'e-signature';
}

/**
 * Every document relevant to a user: uploads on their purchases (with e-sign
 * state), documents still required by steps awaiting them, allotment
 * confirmations for confirmed buy orders, public property documents for
 * properties they hold, and the deed / handover records of owned units.
 */
export function selectDocuments(s: PlatformState, userId: ID): UserDocument[] {
  const docs: UserDocument[] = [];
  const heldPropertyIds = new Set<ID>();
  for (const lot of Object.values(s.lots)) if (lot.userId === userId && lot.status !== 'sold') heldPropertyIds.add(lot.propertyId);

  for (const pp of Object.values(s.purchases)) {
    if (pp.userId !== userId) continue;
    heldPropertyIds.add(pp.propertyId);
    for (const step of pp.steps) {
      const signable = SIGNABLE_STEP_ORDERS.has(step.order);
      const signatures = step.uploads.filter(isSignatureRecord);
      const sigFor = (docId: string) => signatures.find((x) => x.documentId === docId) ?? (signatures.find((x) => !x.documentId) || undefined);
      for (const up of step.uploads) {
        const id = `up:${pp.id}:${step.id}:${up.id}`;
        const isSig = isSignatureRecord(up);
        const sig = isSig ? up : sigFor(id);
        docs.push({
          id,
          title: isSig ? `E-signature · ${up.signedName ?? up.fileName}` : (up.note ?? up.fileName),
          source: 'purchase_upload',
          propertyId: pp.propertyId,
          purchaseId: pp.id,
          stepId: step.id,
          stepTitle: step.title,
          stepTitleBn: step.titleBn,
          stepOrder: step.order,
          at: up.uploadedAt,
          status: isSig ? 'signed' : sig && signable ? 'signed' : up.status,
          url: up.dataUrl,
          fileName: up.fileName,
          note: up.note,
          signable: signable && !isSig,
          upload: up,
          signature: sig,
        });
      }
      if (step.status === 'awaiting_buyer') {
        for (const req of step.requiredDocuments) {
          const already = step.uploads.some((u) => !isSignatureRecord(u) && (u.note ?? u.fileName).toLowerCase().includes(req.toLowerCase().slice(0, 12)));
          if (already) continue;
          const id = `req:${pp.id}:${step.id}:${req}`;
          const sig = signable ? sigFor(id) : undefined;
          docs.push({
            id,
            title: req,
            source: 'purchase_required',
            propertyId: pp.propertyId,
            purchaseId: pp.id,
            stepId: step.id,
            stepTitle: step.title,
            stepTitleBn: step.titleBn,
            stepOrder: step.order,
            at: step.dueAt ?? pp.createdAt,
            status: signable ? (sig ? 'signed' : 'awaiting_signature') : 'pending',
            signable,
            signature: sig,
          });
        }
      }
    }
  }

  for (const o of Object.values(s.orders)) {
    if (o.userId !== userId || o.side !== 'buy' || o.status !== 'confirmed') continue;
    for (const line of o.lines) {
      docs.push({
        id: `allot:${o.id}:${line.propertyId}`,
        title: `Allotment confirmation · ${s.properties[line.propertyId]?.name ?? line.propertyId}`,
        source: 'allotment',
        propertyId: line.propertyId,
        orderId: o.id,
        at: o.updatedAt,
        status: 'available',
        signable: false,
        note: o.id,
      });
    }
  }

  for (const unit of Object.values(s.ownedUnits)) {
    if (unit.userId !== userId) continue;
    const pp = s.purchases[unit.purchaseId];
    heldPropertyIds.add(unit.propertyId);
    const registered = pp && (pp.status === 'registered' || pp.status === 'handed_over');
    if (registered) {
      const deedStep = pp.steps.find((st) => st.order === 7 && st.status === 'done') ?? pp.steps.find((st) => st.status === 'done' && /deed|registration/i.test(st.title));
      docs.push({ id: `unit:${unit.id}:deed`, title: `Registered sale deed · ${unit.unitLabel}`, source: 'owner_unit', propertyId: unit.propertyId, purchaseId: pp.id, ownedUnitId: unit.id, at: deedStep?.completedAt ?? pp.createdAt, status: 'available', signable: false, note: 'deed' });
    }
    if (unit.handoverStatus === 'done' && pp) {
      docs.push({ id: `unit:${unit.id}:handover`, title: `Handover certificate · ${unit.unitLabel}`, source: 'owner_unit', propertyId: unit.propertyId, purchaseId: pp.id, ownedUnitId: unit.id, at: pp.handoverAt ?? pp.createdAt, status: 'available', signable: false, note: 'handover' });
    }
  }

  for (const pid of heldPropertyIds) {
    const p = s.properties[pid];
    if (!p) continue;
    for (const d of p.documents) {
      if (!d.public) continue;
      docs.push({ id: `prop:${pid}:${d.id}`, title: d.title, source: 'property', propertyId: pid, at: d.publishedAt, status: 'available', url: d.url, sizeKb: d.sizeKb, signable: false, note: d.kind });
    }
  }
  return docs.sort((a, b) => b.at.localeCompare(a.at));
}

export interface PendingAction {
  id: string;
  kind: 'upload' | 'rejected' | 'installment' | 'signature';
  purchaseId: ID;
  purchaseLabel: string;
  propertyId: ID;
  stepId?: ID;
  title: string;
  dueAt?: ISODate;
  installmentIndex?: number;
  amount?: Money;
  /** The document to sign (kind 'signature'). */
  documentId?: string;
}

/** What the buyer still has to do across their purchases: uploads, re-uploads, instalments due within 14 days, signatures. */
export function selectPendingActions(s: PlatformState, userId: ID, on: Date = new Date()): PendingAction[] {
  const out: PendingAction[] = [];
  const soon = on.getTime() + 14 * DAY_MS;
  for (const pp of selectPurchases(s, userId)) {
    if (pp.status === 'cancelled' || pp.status === 'handed_over') continue;
    for (const st of pp.steps) {
      if (st.status === 'awaiting_buyer') out.push({ id: `up:${pp.id}:${st.id}`, kind: 'upload', purchaseId: pp.id, purchaseLabel: pp.unitLabel, propertyId: pp.propertyId, stepId: st.id, title: st.title, dueAt: st.dueAt });
      for (const u of st.uploads) if (u.status === 'rejected') out.push({ id: `rej:${pp.id}:${u.id}`, kind: 'rejected', purchaseId: pp.id, purchaseLabel: pp.unitLabel, propertyId: pp.propertyId, stepId: st.id, title: u.fileName, dueAt: st.dueAt });
    }
    pp.installments.forEach((inst, i) => {
      const paymentPending = inst.paymentId && s.payments[inst.paymentId]?.status === 'awaiting_verification';
      if (!inst.paidAt && !paymentPending && new Date(inst.dueAt).getTime() < soon) {
        out.push({ id: `inst:${pp.id}:${i}`, kind: 'installment', purchaseId: pp.id, purchaseLabel: pp.unitLabel, propertyId: pp.propertyId, title: `Instalment ${i + 1}`, dueAt: inst.dueAt, installmentIndex: i, amount: inst.amount });
      }
    });
  }
  for (const d of selectDocuments(s, userId)) {
    if (d.status === 'awaiting_signature' && d.purchaseId) out.push({ id: `sig:${d.id}`, kind: 'signature', purchaseId: d.purchaseId, purchaseLabel: s.purchases[d.purchaseId]?.unitLabel ?? '', propertyId: d.propertyId, stepId: d.stepId, title: d.title, dueAt: d.at, documentId: d.id });
  }
  return out.sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'));
}

/** Notices the user has not opened yet (visible notices minus User.readNoticeIds). */
export function selectUnreadNotices(s: PlatformState, userId: ID, propertyId?: ID): Notice[] {
  const read = new Set(s.users[userId]?.readNoticeIds ?? []);
  return selectNotices(s, propertyId).filter((n) => !read.has(n.id));
}

export interface PortalCounts {
  cart: number;
  orders: number;
  payments: number;
  paperwork: number;
  notifications: number;
  notices: number;
}

/** Badge counts for the portal shell nav. */
export function selectPortalCounts(s: PlatformState, userId: ID): PortalCounts {
  const cart = selectCart(s, userId);
  const orders = Object.values(s.orders).filter((o) => o.userId === userId && (o.status === 'pending_payment' || o.status === 'verifying')).length;
  const payments = Object.values(s.payments).filter((p) => p.userId === userId && p.status === 'awaiting_verification').length;
  return {
    cart: cart ? cart.lines.reduce((a, l) => a + l.shares, 0) : 0,
    orders,
    payments,
    paperwork: selectPendingActions(s, userId).length,
    notifications: selectUnreadCount(s, userId),
    notices: selectUnreadNotices(s, userId).length,
  };
}

export interface AdminCounts {
  registrations: number;
  kyc: number;
  payments: number;
  trades: number;
  paperwork: number;
  leads: number;
  moderation: number;
}

/** Badge counts for the admin shell nav (queue sizes). */
export function selectAdminCounts(s: PlatformState, on: Date = new Date()): AdminCounts {
  const t = on.getTime();
  const paperwork = Object.values(s.purchases).reduce((a, pp) => a + pp.steps.filter((st) => st.status === 'awaiting_admin' || (st.dueAt && st.status !== 'done' && new Date(st.dueAt).getTime() < t)).length, 0);
  return {
    registrations: selectRegistrationQueue(s).length,
    kyc: selectKycQueue(s).length,
    payments: selectPendingPayments(s).length,
    trades: selectPendingSellBacks(s).length,
    paperwork,
    leads: Object.values(s.leads).filter((l) => l.stage === 'new').length,
    moderation: Object.values(s.posts).filter((p) => p.hidden).length,
  };
}

export function selectPurchases(s: PlatformState, userId: ID): PermanentPurchase[] {
  return Object.values(s.purchases).filter((p) => p.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function purchaseProgress(p: PermanentPurchase): { done: number; total: number; pct: number; current?: PermanentPurchase['steps'][number] } {
  const done = p.steps.filter((st) => st.status === 'done').length;
  return { done, total: p.steps.length, pct: Math.round((done / p.steps.length) * 100), current: p.steps.find((st) => st.status !== 'done') };
}

export function selectFeed(s: PlatformState, channel: Post['channel'] | 'all' = 'all', includeHidden = false): Post[] {
  return Object.values(s.posts)
    .filter((p) => (channel === 'all' || p.channel === channel) && (includeHidden || !p.hidden))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function selectNotices(s: PlatformState, propertyId?: ID, on: Date = new Date()): PlatformState['notices'][string][] {
  const t = on.getTime();
  return Object.values(s.notices)
    .filter((n) => (!n.scheduledFor || new Date(n.scheduledFor).getTime() <= t) && (!n.expiresAt || new Date(n.expiresAt).getTime() > t) && (!propertyId || !n.propertyId || n.propertyId === propertyId))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt));
}

// ---------- hooks ----------

export function usePlatform(): PlatformState {
  return useStore((st) => st.state);
}

export function useReady(): boolean {
  return useStore((st) => st.ready);
}

export function useSession() {
  return useStore((st) => st.session);
}

export function useCurrentUser(): User | undefined {
  return useStore((st) => (st.session.userId ? st.state.users[st.session.userId] : undefined));
}

export function useCurrentStaff(): User | undefined {
  return useStore((st) => (st.session.staffId ? st.state.staff[st.session.staffId] : undefined));
}

export function useProperty(idOrSlug: ID | undefined): Property | undefined {
  const s = usePlatform();
  return useMemo(() => (idOrSlug ? selectProperty(s, idOrSlug) : undefined), [s, idOrSlug]);
}

export function useProperties(): Property[] {
  const s = usePlatform();
  return useMemo(() => selectProperties(s), [s]);
}

export function usePriceSeries(propertyId: ID | undefined, days?: number): PricePoint[] {
  const s = usePlatform();
  return useMemo(() => (propertyId ? selectPriceSeries(s, propertyId, days) : []), [s, propertyId, days]);
}

export function usePortfolio(userId: ID | undefined | null): Portfolio | undefined {
  const s = usePlatform();
  return useMemo(() => (userId ? selectPortfolio(s, userId) : undefined), [s, userId]);
}

export function useLots(userId: ID | undefined | null, includeSold = false): LotView[] {
  const s = usePlatform();
  return useMemo(() => (userId ? selectLotViews(s, userId, undefined, includeSold) : []), [s, userId, includeSold]);
}

export function useCart(userId: ID | undefined | null): Order | undefined {
  const s = usePlatform();
  return useMemo(() => (userId ? selectCart(s, userId) : undefined), [s, userId]);
}

export function useLeaderboard(limit?: number, viewerId?: ID): LeaderboardRow[] {
  const s = usePlatform();
  return useMemo(() => selectLeaderboard(s, limit, viewerId), [s, limit, viewerId]);
}

export function useAdminKpis(): AdminKpis {
  const s = usePlatform();
  return useMemo(() => selectAdminKpis(s), [s]);
}

export function useLeadFunnel(): LeadFunnel {
  const s = usePlatform();
  return useMemo(() => selectLeadFunnel(s), [s]);
}

export function useUnreadCount(userId: ID | undefined | null): number {
  return useStore((st) => (userId ? selectUnreadCount(st.state, userId) : 0));
}

export function useReferralTree(userId: ID | undefined | null): ReferralTree | undefined {
  const s = usePlatform();
  return useMemo(() => (userId ? selectReferralTree(s, userId) : undefined), [s, userId]);
}

export function useSettings(): ReturnType<typeof selectSettings> {
  const settings = useStore((st) => st.state.settings);
  return useMemo(() => selectSettings({ settings }), [settings]);
}

export function useUnits(propertyId?: ID): Unit[] {
  const s = usePlatform();
  return useMemo(() => selectUnits(s, propertyId), [s, propertyId]);
}

export function useDocuments(userId: ID | undefined | null): UserDocument[] {
  const s = usePlatform();
  return useMemo(() => (userId ? selectDocuments(s, userId) : []), [s, userId]);
}

export function usePendingActions(userId: ID | undefined | null): PendingAction[] {
  const s = usePlatform();
  return useMemo(() => (userId ? selectPendingActions(s, userId) : []), [s, userId]);
}

export function usePortalCounts(userId: ID | undefined | null): PortalCounts | undefined {
  const s = usePlatform();
  return useMemo(() => (userId && s.users[userId] ? selectPortalCounts(s, userId) : undefined), [s, userId]);
}

export function useAdminCounts(): AdminCounts {
  const s = usePlatform();
  return useMemo(() => selectAdminCounts(s), [s]);
}
