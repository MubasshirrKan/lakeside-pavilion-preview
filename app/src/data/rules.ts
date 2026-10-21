// Pure business rules: maturity, lot state, early-exit penalty, buy-back windows,
// affiliate bonus maths, maker-checker threshold, cool-off. No store access.

import type {
  AffiliateRules,
  ISODate,
  Lot,
  Money,
  PlatformSettings,
  PlatformState,
  ShareRules,
} from './types.ts';

export const DAY_MS = 86_400_000;

export const DEFAULT_SHARE_RULES: ShareRules = {
  version: 1,
  effectiveFrom: '2025-07-01T00:00:00.000Z',
  maturityMonths: 12,
  minHoldDays: 90,
  penaltyTiers: [
    { fromDay: 90, toDay: 180, penaltyPct: 5 },
    { fromDay: 180, toDay: 365, penaltyPct: 2.5 },
  ],
  buyBackWindows: [
    { month: 5, days: [1, 15] },
    { month: 11, days: [1, 15] },
  ],
  coolOffHours: 24,
  maxSharesPerInvestorPct: 5,
  note: 'Initial share rules: 12-month maturity, 90-day minimum hold, two buy-back windows a year.',
};

export const DEFAULT_AFFILIATE_RULES: AffiliateRules = {
  version: 1,
  effectiveFrom: '2025-07-01T00:00:00.000Z',
  inviterBonusPct: 2,
  inviteeBonusPct: 1,
  capPerReferral: 10_000,
  tiers: [
    { minReferrals: 0, name: 'Bronze', bonusMultiplier: 1 },
    { minReferrals: 5, name: 'Silver', bonusMultiplier: 1.25 },
    { minReferrals: 15, name: 'Gold', bonusMultiplier: 1.5 },
  ],
  requiresKycApproved: true,
  clawbackOnEarlyExitDays: 90,
};

export const DEFAULT_SETTINGS: PlatformSettings = {
  makerCheckerThreshold: 500_000,
  usdRate: 122,
  orderFeePct: 0.5,
  cashReportThreshold: 1_000_000,
  purchaseFees: {
    stampDutyPct: 1.5,
    registrationFeePct: 1,
    localGovtTaxPct: 2,
    gainTaxPct: 4,
    rajukTransferPct: 4,
    vatPct: 2,
  },
  engine: { enabled: true, speed: 1 },
  leaderboard: { enabled: true, size: 50, hiddenUserIds: [] },
  contact: {
    phone: '+8809612345678',
    whatsapp: '+8801711000000',
    email: 'invest@lakesidepavilion.com.bd',
    officeAddress: 'Lakeside Pavilion Sales Lounge, Plot 12, Sector 7, Purbachal New Town, Dhaka',
  },
  paymentChannels: {
    bkash: { accountLabel: 'Lakeside Pavilion Ltd (Merchant)', number: '01711-000000', ussd: '*247#', maxPerTxn: 25_000 },
    nagad: { accountLabel: 'Lakeside Pavilion Ltd (Merchant)', number: '01711-000000', ussd: '*167#', maxPerTxn: 25_000 },
    rocket: { accountLabel: 'Lakeside Pavilion Ltd (Merchant)', number: '017110000001', ussd: '*322#', maxPerTxn: 25_000 },
    upay: { accountLabel: 'Lakeside Pavilion Ltd (Merchant)', number: '01711-000000', ussd: '*268#', maxPerTxn: 25_000 },
    bank: { accountName: 'Lakeside Pavilion Ltd', accountNumber: '1501-2034-5678-901', bankName: 'BRAC Bank PLC', branch: 'Gulshan', routingNumber: '060261726', swift: 'BRAKBDDH' },
    bankRails: {
      beftn: 'BEFTN: same or next banking day, no amount limit, usually free.',
      npsb: 'NPSB: instant, up to ৳5,00,000 per transfer from most banks.',
      rtgs: 'RTGS: same-day for ৳1,00,000 and above, bank charges apply.',
    },
    payOrderPayee: 'Lakeside Pavilion Ltd',
    etaHours: { bkash: 2, nagad: 2, rocket: 2, upay: 2, card: 4, netbanking: 4, bank_transfer: 24, deposit_slip: 24, pay_order: 48, cash_office: 8 },
  },
  office: {
    name: 'Lakeside Pavilion Sales Lounge',
    address: 'Plot 12, Sector 7, Purbachal New Town, Dhaka',
    hours: { days: 'Sat–Thu', open: '10:00', close: '18:00' },
    phone: '+8809612345678',
    whatsapp: '+8801711000000',
    email: 'invest@lakesidepavilion.com.bd',
  },
};

// ---------- accessors ----------

export function currentShareRules(state: Pick<PlatformState, 'shareRules'>): ShareRules {
  return state.shareRules[state.shareRules.length - 1] ?? DEFAULT_SHARE_RULES;
}

export function currentAffiliateRules(state: Pick<PlatformState, 'affiliateRules'>): AffiliateRules {
  return state.affiliateRules[state.affiliateRules.length - 1] ?? DEFAULT_AFFILIATE_RULES;
}

export function settingsOf(state: Pick<PlatformState, 'settings'>): PlatformSettings {
  return state.settings ?? DEFAULT_SETTINGS;
}

// ---------- dates ----------

export function addMonths(iso: ISODate, months: number): ISODate {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString();
}

export function addDays(iso: ISODate, days: number): ISODate {
  return new Date(new Date(iso).getTime() + days * DAY_MS).toISOString();
}

export function daysBetween(fromIso: ISODate, toIso: ISODate): number {
  return Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / DAY_MS);
}

/** Maturity date for a purchase under the given rules (default 12 months). */
export function maturityDate(purchasedAt: ISODate, rules: ShareRules = DEFAULT_SHARE_RULES): ISODate {
  return addMonths(purchasedAt, rules.maturityMonths);
}

// ---------- lot state ----------

export type LotMaturityState = 'locked' | 'penalty' | 'free';

export interface LotStateInfo {
  state: LotMaturityState;
  daysHeld: number;
  /** Days until the lot can be sold without hardship approval (0 when past). */
  daysToUnlock: number;
  /** Days until maturity (0 when matured). */
  daysToMaturity: number;
  maturesAt: ISODate;
  /** Penalty that would apply to a sale today (0 when free). */
  penaltyPct: number;
  /** Penalty band label, e.g. "90-180 days" or undefined. */
  band?: string;
}

export function penaltyPctForDays(daysHeld: number, rules: ShareRules = DEFAULT_SHARE_RULES): number {
  for (const t of rules.penaltyTiers) {
    if (daysHeld >= t.fromDay && daysHeld < t.toDay) return t.penaltyPct;
  }
  return 0;
}

/** Lot maturity state on a date (default: now). */
export function lotStateOn(
  lot: Pick<Lot, 'purchasedAt' | 'maturesAt'>,
  on: ISODate = new Date().toISOString(),
  rules: ShareRules = DEFAULT_SHARE_RULES,
): LotStateInfo {
  const daysHeld = Math.max(0, daysBetween(lot.purchasedAt, on));
  const maturesAt = lot.maturesAt || maturityDate(lot.purchasedAt, rules);
  const daysToMaturity = Math.max(0, daysBetween(on, maturesAt));
  const matured = new Date(on).getTime() >= new Date(maturesAt).getTime();
  if (matured) {
    return { state: 'free', daysHeld, daysToUnlock: 0, daysToMaturity: 0, maturesAt, penaltyPct: 0 };
  }
  if (daysHeld < rules.minHoldDays) {
    return {
      state: 'locked',
      daysHeld,
      daysToUnlock: rules.minHoldDays - daysHeld,
      daysToMaturity,
      maturesAt,
      penaltyPct: penaltyPctForDays(rules.minHoldDays, rules),
    };
  }
  const penaltyPct = penaltyPctForDays(daysHeld, rules);
  const tier = rules.penaltyTiers.find((t) => daysHeld >= t.fromDay && daysHeld < t.toDay);
  return {
    state: penaltyPct > 0 ? 'penalty' : 'free',
    daysHeld,
    daysToUnlock: 0,
    daysToMaturity,
    maturesAt,
    penaltyPct,
    band: tier ? `${tier.fromDay}-${tier.toDay} days` : undefined,
  };
}

export interface SalePreview {
  allowed: boolean;
  /** Why not allowed (locked) or informational. */
  reason?: string;
  requiresHardship: boolean;
  state: LotMaturityState;
  daysHeld: number;
  shares: number;
  buyBackPrice: Money;
  gross: Money;
  penaltyPct: number;
  penaltyAmount: Money;
  net: Money;
  /** Paid-in cost of the shares being sold. */
  cost: Money;
  /** Appreciation before penalty. */
  appreciation: Money;
}

/** Penalty and proceeds for selling `shares` of a lot back on a date at the published buy-back price. */
export function penaltyForSale(
  lot: Pick<Lot, 'purchasedAt' | 'maturesAt' | 'unitPrice' | 'shares'>,
  buyBackPrice: Money,
  on: ISODate = new Date().toISOString(),
  rules: ShareRules = DEFAULT_SHARE_RULES,
  shares: number = lot.shares,
  hardship = false,
): SalePreview {
  const info = lotStateOn(lot, on, rules);
  const qty = Math.max(0, Math.min(shares, lot.shares));
  const gross = Math.round(qty * buyBackPrice);
  const cost = Math.round(qty * lot.unitPrice);
  const locked = info.state === 'locked';
  const penaltyPct = locked ? 0 : info.penaltyPct;
  const penaltyAmount = Math.round((gross * penaltyPct) / 100);
  return {
    allowed: !locked || hardship,
    reason: locked
      ? hardship
        ? 'Hardship override: sale before the minimum hold period, subject to admin approval.'
        : `Locked: shares can be sold after ${rules.minHoldDays} days (${info.daysToUnlock} days left) unless admin approves a hardship request.`
      : penaltyPct > 0
        ? `Early exit before maturity: ${penaltyPct}% penalty applies (${info.band}).`
        : 'Matured: no penalty.',
    requiresHardship: locked,
    state: info.state,
    daysHeld: info.daysHeld,
    shares: qty,
    buyBackPrice,
    gross,
    penaltyPct,
    penaltyAmount,
    net: gross - penaltyAmount,
    cost,
    appreciation: gross - cost,
  };
}

// ---------- buy-back windows ----------

export interface BuyBackWindow {
  opensAt: ISODate;
  closesAt: ISODate;
  label: string;
}

function windowFor(year: number, w: ShareRules['buyBackWindows'][number]): BuyBackWindow {
  const opensAt = new Date(Date.UTC(year, w.month - 1, w.days[0], 0, 0, 0)).toISOString();
  const closesAt = new Date(Date.UTC(year, w.month - 1, w.days[1], 23, 59, 59, 999)).toISOString();
  const monthName = new Date(Date.UTC(year, w.month - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return { opensAt, closesAt, label: `${monthName} ${w.days[0]}-${w.days[1]}, ${year}` };
}

export function isBuyBackWindowOpen(
  on: ISODate = new Date().toISOString(),
  rules: ShareRules = DEFAULT_SHARE_RULES,
): BuyBackWindow | null {
  const d = new Date(on);
  const year = d.getUTCFullYear();
  const t = d.getTime();
  for (const w of rules.buyBackWindows) {
    const win = windowFor(year, w);
    if (t >= new Date(win.opensAt).getTime() && t <= new Date(win.closesAt).getTime()) return win;
  }
  return null;
}

export function nextBuyBackWindow(
  on: ISODate = new Date().toISOString(),
  rules: ShareRules = DEFAULT_SHARE_RULES,
): BuyBackWindow {
  const d = new Date(on);
  const t = d.getTime();
  const candidates: BuyBackWindow[] = [];
  for (const year of [d.getUTCFullYear(), d.getUTCFullYear() + 1]) {
    for (const w of rules.buyBackWindows) candidates.push(windowFor(year, w));
  }
  candidates.sort((a, b) => a.opensAt.localeCompare(b.opensAt));
  return candidates.find((c) => new Date(c.closesAt).getTime() >= t) ?? candidates[0];
}

// ---------- affiliate ----------

export function affiliateTier(
  qualifiedReferrals: number,
  rules: AffiliateRules = DEFAULT_AFFILIATE_RULES,
): AffiliateRules['tiers'][number] {
  const sorted = [...rules.tiers].sort((a, b) => a.minReferrals - b.minReferrals);
  let current = sorted[0];
  for (const t of sorted) if (qualifiedReferrals >= t.minReferrals) current = t;
  return current;
}

export function nextAffiliateTier(
  qualifiedReferrals: number,
  rules: AffiliateRules = DEFAULT_AFFILIATE_RULES,
): AffiliateRules['tiers'][number] | undefined {
  const sorted = [...rules.tiers].sort((a, b) => a.minReferrals - b.minReferrals);
  return sorted.find((t) => t.minReferrals > qualifiedReferrals);
}

export interface AffiliateBonus {
  inviter: Money;
  invitee: Money;
  tier: string;
  multiplier: number;
  capped: boolean;
}

/** Bonus for an invitee's first verified purchase. Inviter bonus is tier-multiplied, both are capped. */
export function affiliateBonus(
  firstPurchaseAmount: Money,
  inviterQualifiedReferrals = 0,
  rules: AffiliateRules = DEFAULT_AFFILIATE_RULES,
): AffiliateBonus {
  const tier = affiliateTier(inviterQualifiedReferrals, rules);
  const rawInviter = Math.round((firstPurchaseAmount * rules.inviterBonusPct * tier.bonusMultiplier) / 100);
  const rawInvitee = Math.round((firstPurchaseAmount * rules.inviteeBonusPct) / 100);
  const inviter = Math.min(rawInviter, rules.capPerReferral);
  const invitee = Math.min(rawInvitee, rules.capPerReferral);
  return {
    inviter,
    invitee,
    tier: tier.name,
    multiplier: tier.bonusMultiplier,
    capped: rawInviter > rules.capPerReferral || rawInvitee > rules.capPerReferral,
  };
}

/** Whether a bonus can be clawed back because the invitee exited within the clawback period. */
export function isWithinClawback(
  firstPurchaseAt: ISODate,
  exitAt: ISODate,
  rules: AffiliateRules = DEFAULT_AFFILIATE_RULES,
): boolean {
  return daysBetween(firstPurchaseAt, exitAt) < rules.clawbackOnEarlyExitDays;
}

// ---------- maker-checker, cool-off ----------

/** Payments at or above the threshold need a second admin to confirm. */
export function needsChecker(amount: Money, threshold: Money = DEFAULT_SETTINGS.makerCheckerThreshold): boolean {
  return amount >= threshold;
}

export function coolOffExpiry(createdAt: ISODate, rules: ShareRules = DEFAULT_SHARE_RULES): ISODate {
  return new Date(new Date(createdAt).getTime() + rules.coolOffHours * 3_600_000).toISOString();
}

export function isWithinCoolOff(
  createdAt: ISODate,
  on: ISODate = new Date().toISOString(),
  rules: ShareRules = DEFAULT_SHARE_RULES,
): boolean {
  return new Date(on).getTime() <= new Date(coolOffExpiry(createdAt, rules)).getTime();
}

// ---------- misc ----------

/** Order fee on a buy subtotal. */
export function orderFee(subtotal: Money, settings: PlatformSettings = DEFAULT_SETTINGS): Money {
  return Math.round((subtotal * settings.orderFeePct) / 100);
}

/** Permanent purchase fee breakdown for a deed value (admin-editable rates). */
export function purchaseFeeBreakdown(deedValue: Money, settings: PlatformSettings = DEFAULT_SETTINGS) {
  const f = settings.purchaseFees;
  const line = (label: string, pct: number) => ({ label, pct, amount: Math.round((deedValue * pct) / 100) });
  const lines = [
    line('Stamp duty', f.stampDutyPct),
    line('Registration fee', f.registrationFeePct),
    line('Local government tax', f.localGovtTaxPct),
    line('RAJUK transfer / registration tax', f.rajukTransferPct),
    line('VAT (rate to be confirmed)', f.vatPct),
  ];
  const total = lines.reduce((a, l) => a + l.amount, 0);
  return { lines, total, totalPct: lines.reduce((a, l) => a + l.pct, 0) };
}

/** Projected value given an annual appreciation rate; always label as a projection in UI. */
export function projectedValue(invested: Money, annualPct: number, years: number): Money {
  return Math.round(invested * Math.pow(1 + annualPct / 100, years));
}

/** Election eligibility helpers per PLAN 3.5 (one person one vote). */
export const ELECTION_RULES = {
  voterMinHoldDays: 30,
  candidateMinHoldDays: 90,
  nominationsRequired: 10,
  termMonths: 12,
  votingWindowDays: 7,
  recallPct: 25,
} as const;
