// Adapter between the AI layer and the data layer (@/data). Every read goes
// through here so the chat/voice code never touches store internals, and so a
// missing or renamed data export breaks exactly one file.
//
// TODO(data) notes are places where the AI layer makes an assumption about the
// data layer that the data agent should confirm.

import {
  boot,
  buildReportData,
  currentAffiliateRules,
  currentShareRules,
  getState,
  isBuyBackWindowOpen,
  leads as leadActions,
  nextBuyBackWindow,
  PAYMENT_METHOD_INFO,
  selectAdminKpis,
  selectKycQueue,
  selectLeadFunnel,
  selectOrders,
  selectOwnedUnits,
  selectPayments,
  selectPendingPayments,
  selectPendingSellBacks,
  selectPortfolio,
  selectPriceSeries,
  selectProgress,
  selectProperties,
  selectProperty,
  selectPurchases,
  settingsOf,
  useStore,
} from '@/data';
import type { AffiliateRules, ID, Lead, LeadSource, PlatformSettings, PlatformState, Property, ReportKind, ShareRules, User, UserRole } from '@/data/types';
import { getSession as getLibSession } from '@/lib/session';

// ---------- boot ----------

let bootPromise: Promise<void> | null = null;

/**
 * Make sure the platform state is loaded. main.tsx does not call initData()
 * yet (TODO(data): confirm where boot happens); boot() is idempotent so calling
 * it here is safe even when another layer boots first.
 */
export function ensureData(): Promise<void> {
  if (useStore.getState().ready) return Promise.resolve();
  if (!bootPromise) {
    bootPromise = boot()
      .then(() => undefined)
      .catch((e) => {
        console.warn('[ai] data boot failed', e);
      });
  }
  return bootPromise;
}

export function isDataReady(): boolean {
  return useStore.getState().ready;
}

export function state(): PlatformState {
  return getState();
}

// ---------- session / identity ----------

export interface ResolvedIdentity {
  role: UserRole | null;
  userId?: ID;
  staffId?: ID;
  user?: User;
  staff?: User;
}

/**
 * Resolve who is signed in from the router session (`@/lib/session`), the single
 * source of identity. Its ids are seed ids, so they are looked up directly; an
 * id that does not exist in state yields a public (anonymous) identity.
 */
export function resolveIdentity(): ResolvedIdentity {
  const s = getState();
  const lib = safe(() => getLibSession(), null);
  const role: UserRole | null = lib?.role ?? null;

  let userId: ID | undefined;
  let staffId: ID | undefined;

  if (role === 'investor' || role === 'owner') {
    if (lib?.userId && s.users[lib.userId]) userId = lib.userId;
  } else if (role === 'admin') {
    if (lib?.userId && s.staff[lib.userId]) staffId = lib.userId;
  }

  return {
    role,
    userId,
    staffId,
    user: userId ? s.users[userId] : undefined,
    staff: staffId ? s.staff[staffId] : undefined,
  };
}

// ---------- rules & settings ----------

export function shareRules(): ShareRules {
  return currentShareRules(getState());
}

export function affiliateRules(): AffiliateRules {
  return currentAffiliateRules(getState());
}

export function settings(): PlatformSettings {
  return settingsOf(getState());
}

export function buyBackWindowInfo(): { open: boolean; label: string; opensAt: string; closesAt: string } {
  const rules = shareRules();
  const open = isBuyBackWindowOpen(undefined, rules);
  const next = open ?? nextBuyBackWindow(undefined, rules);
  return { open: !!open, label: next.label, opensAt: next.opensAt, closesAt: next.closesAt };
}

// ---------- properties ----------

export interface PropertyFacts {
  id: ID;
  slug: string;
  name: string;
  nameBn?: string;
  type: Property['type'];
  status: Property['status'];
  headline: string;
  description: string;
  sharePrice: number;
  buyBackPrice: number;
  minShares: number;
  minInvestment: number;
  maxSharesPerInvestor: number;
  totalShares: number;
  sharesAvailable: number;
  soldPct: number;
  valuation: number;
  valuationDate: string;
  areaSqft: number;
  floors?: string;
  amenities: string[];
  progressPct: number;
  tradingFrozen: boolean;
  location: string;
  travelTimes: { to: string; minutes: number }[];
  publicDocuments: { title: string; kind: string }[];
  path: string;
}

export function propertyFacts(p: Property): PropertyFacts {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    nameBn: p.nameBn,
    type: p.type,
    status: p.status,
    headline: p.headline,
    description: p.description,
    sharePrice: p.sharePrice,
    buyBackPrice: p.buyBackPrice,
    minShares: p.minShares,
    minInvestment: p.minShares * p.sharePrice,
    maxSharesPerInvestor: p.maxSharesPerInvestor,
    totalShares: p.totalShares,
    sharesAvailable: p.sharesAvailable,
    soldPct: p.totalShares ? Math.round(((p.totalShares - p.sharesAvailable) / p.totalShares) * 100) : 0,
    valuation: p.valuation,
    valuationDate: p.valuationDate,
    areaSqft: p.areaSqft,
    floors: p.floors,
    amenities: p.amenities,
    progressPct: safe(() => selectProgress(p), 0),
    tradingFrozen: p.tradingFrozen,
    location: p.location?.label ?? 'Purbachal New Town, Dhaka',
    travelTimes: p.location?.travelTimes ?? [],
    publicDocuments: (p.documents ?? []).filter((d) => d.public).map((d) => ({ title: d.title, kind: d.kind })),
    path: `/market/${p.slug}`,
  };
}

export function allProperties(): PropertyFacts[] {
  return safe(() => selectProperties(getState()).map(propertyFacts), []);
}

export function findProperty(slugOrIdOrName: string): PropertyFacts | undefined {
  const s = getState();
  const q = slugOrIdOrName.trim().toLowerCase();
  let p = safe(() => selectProperty(s, slugOrIdOrName), undefined);
  if (!p) {
    const all = Object.values(s.properties);
    p =
      all.find((x) => x.slug.toLowerCase() === q || x.id.toLowerCase() === q) ??
      all.find((x) => x.name.toLowerCase().includes(q) || (x.nameBn ?? '').includes(slugOrIdOrName)) ??
      all.find((x) => x.type === q || q.includes(x.type));
  }
  return p ? propertyFacts(p) : undefined;
}

export function priceHistory(propertyId: ID, days = 90): { date: string; sell: number; buyBack: number }[] {
  const s = getState();
  const p = safe(() => selectProperty(s, propertyId), undefined);
  if (!p) return [];
  return safe(() => selectPriceSeries(s, p.id, days), []).map((pt) => ({ date: pt.date.slice(0, 10), sell: pt.sell, buyBack: pt.buyBack }));
}

/** Downsample a series to at most `max` points (keeps first and last). */
export function downsample<T>(series: T[], max = 40): T[] {
  if (series.length <= max) return series;
  const step = (series.length - 1) / (max - 1);
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(series[Math.round(i * step)]);
  return out;
}

// ---------- portfolio (own data only) ----------

export interface PortfolioSummary {
  userId: ID;
  name: string;
  kycStatus: string;
  kycLevel: number;
  canTrade: boolean;
  value: number;
  invested: number;
  unrealised: number;
  unrealisedPct: number;
  realised: number;
  change: Record<string, { abs: number; pct: number }>;
  counts: { locked: number; penalty: number; free: number; pendingSale: number };
  nextMaturity?: { property: string; maturesAt: string; days: number };
  byProperty: { property: string; slug: string; shares: number; invested: number; value: number; appreciationPct: number; weightPct: number }[];
  lots: {
    id: ID;
    property: string;
    shares: number;
    unitPrice: number;
    purchasedAt: string;
    maturesAt: string;
    state: string;
    daysHeld: number;
    daysToMaturity: number;
    penaltyPct: number;
    value: number;
    netIfSoldToday: number;
    status: string;
  }[];
  pendingOrders: { id: ID; side: string; status: string; total: number; createdAt: string }[];
  pendingPayments: { id: ID; method: string; amount: number; status: string; submittedAt: string }[];
  purchases: { id: ID; unit: string; status: string; paidToDate: number; price: number; stepsDone: number; stepsTotal: number }[];
  ownedUnits: { id: ID; unit: string; handoverStatus: string; openMaintenance: number; unpaidServiceCharges: number }[];
  referralCode?: string;
}

export function portfolioSummary(userId: ID): PortfolioSummary | undefined {
  const s = getState();
  const user = s.users[userId];
  if (!user) return undefined;
  const pf = safe(() => selectPortfolio(s, userId), undefined);
  if (!pf) return undefined;
  const pendingPayments = safe(() => selectPayments(s, userId), []).filter((p) => p.status === 'awaiting_verification');
  const orders = safe(() => selectOrders(s, userId), []);
  const purchases = safe(() => selectPurchases(s, userId), []);
  const units = safe(() => selectOwnedUnits(s, userId), []);
  return {
    userId,
    name: user.name,
    kycStatus: user.kyc?.status ?? 'unknown',
    kycLevel: user.kyc?.level ?? 0,
    canTrade: user.registrationStatus === 'approved' && user.kyc?.status === 'approved',
    value: pf.value,
    invested: pf.invested,
    unrealised: pf.unrealised,
    unrealisedPct: round(pf.unrealisedPct),
    realised: pf.realised,
    change: Object.fromEntries(Object.entries(pf.change).map(([k, v]) => [k, { abs: v.abs, pct: round(v.pct) }])),
    counts: pf.counts,
    nextMaturity: pf.nextMaturity ? { property: pf.nextMaturity.property.name, maturesAt: pf.nextMaturity.maturesAt.slice(0, 10), days: pf.nextMaturity.days } : undefined,
    byProperty: pf.byProperty.map((b) => ({
      property: b.property.name,
      slug: b.property.slug,
      shares: b.shares,
      invested: b.invested,
      value: b.value,
      appreciationPct: round(b.appreciationPct),
      weightPct: round(b.weightPct),
    })),
    lots: pf.lots.map((l) => ({
      id: l.lot.id,
      property: l.property.name,
      shares: l.lot.shares,
      unitPrice: l.lot.unitPrice,
      purchasedAt: l.lot.purchasedAt.slice(0, 10),
      maturesAt: l.info.maturesAt.slice(0, 10),
      state: l.lot.status === 'pending_sale' ? 'pending_sale' : l.state,
      daysHeld: l.info.daysHeld,
      daysToMaturity: l.info.daysToMaturity,
      penaltyPct: l.penaltyPct,
      value: l.value,
      netIfSoldToday: l.netIfSold,
      status: l.lot.status,
    })),
    pendingOrders: orders
      .filter((o) => o.status === 'pending_payment' || o.status === 'verifying')
      .map((o) => ({ id: o.id, side: o.side, status: o.status, total: o.total, createdAt: o.createdAt.slice(0, 10) })),
    pendingPayments: pendingPayments.map((p) => ({ id: p.id, method: p.method, amount: p.amount, status: p.status, submittedAt: p.submittedAt.slice(0, 10) })),
    purchases: purchases.map((p) => ({
      id: p.id,
      unit: p.unitLabel,
      status: p.status,
      paidToDate: p.paidToDate,
      price: p.price,
      stepsDone: p.steps.filter((st) => st.status === 'done').length,
      stepsTotal: p.steps.length,
    })),
    ownedUnits: units.map((u) => ({
      id: u.id,
      unit: u.unitLabel,
      handoverStatus: u.handoverStatus,
      openMaintenance: u.maintenanceRequests.filter((m) => m.status !== 'closed').length,
      unpaidServiceCharges: u.serviceCharges.filter((c) => !c.paidAt).length,
    })),
    referralCode: user.referralCode,
  };
}

/** Portfolio value history for charts (uses the portfolio's own change figures + price history of held properties). */
export function portfolioValueSeries(userId: ID, days = 90): { date: string; value: number }[] {
  const s = getState();
  const pf = safe(() => selectPortfolio(s, userId), undefined);
  if (!pf || pf.lots.length === 0) return [];
  const byProp = new Map<ID, number>();
  for (const l of pf.lots) byProp.set(l.property.id, (byProp.get(l.property.id) ?? 0) + l.lot.shares);
  const dates = new Set<string>();
  const seriesByProp = new Map<ID, Map<string, number>>();
  for (const [pid] of byProp) {
    const p = s.properties[pid];
    const spread = p && p.sharePrice ? p.buyBackPrice / p.sharePrice : 0.97;
    const m = new Map<string, number>();
    for (const pt of safe(() => selectPriceSeries(s, pid, days), [])) {
      const d = pt.date.slice(0, 10);
      m.set(d, Math.round(pt.sell * spread));
      dates.add(d);
    }
    seriesByProp.set(pid, m);
  }
  const sorted = Array.from(dates).sort();
  const last = new Map<ID, number>();
  const out: { date: string; value: number }[] = [];
  for (const d of sorted) {
    let v = 0;
    for (const [pid, shares] of byProp) {
      const price = seriesByProp.get(pid)?.get(d) ?? last.get(pid) ?? s.properties[pid]?.buyBackPrice ?? 0;
      last.set(pid, price);
      v += shares * price;
    }
    out.push({ date: d, value: v });
  }
  return out;
}

// ---------- payments & KYC facts ----------

export function paymentMethods(): { key: string; label: string; labelBn: string; group: string; hint: string }[] {
  return safe(
    () => Object.entries(PAYMENT_METHOD_INFO).map(([key, v]) => ({ key, label: v.label, labelBn: v.labelBn, group: v.group, hint: v.hint })),
    [],
  );
}

// ---------- admin aggregates ----------

export function adminKpis() {
  return safe(() => selectAdminKpis(getState()), undefined);
}

export function kycQueue(limit = 25) {
  const s = getState();
  const list = safe(() => selectKycQueue(s), []);
  return {
    total: list.length,
    byStatus: countBy(list, (u) => u.kyc.status),
    byLevel: countBy(list, (u) => String(u.kyc.level)),
    oldestSubmittedAt: list.map((u) => u.kyc.submittedAt).filter(Boolean).sort()[0],
    // Names only (no NID / document data) for the console assistant.
    items: list.slice(0, limit).map((u) => ({
      userId: u.id,
      name: u.name,
      status: u.kyc.status,
      level: u.kyc.level,
      submittedAt: u.kyc.submittedAt?.slice(0, 10),
      isNrb: u.isNrb,
      pep: u.kyc.pep,
      documents: u.kyc.documents.length,
      path: `/admin/kyc/${u.id}`,
    })),
  };
}

export function paymentQueue(limit = 25) {
  const s = getState();
  const list = safe(() => selectPendingPayments(s), []);
  const sells = safe(() => selectPendingSellBacks(s), []);
  const threshold = settings().makerCheckerThreshold;
  return {
    total: list.length,
    totalAmount: list.reduce((a, p) => a + p.amount, 0),
    aboveMakerChecker: list.filter((p) => p.amount >= threshold).length,
    makerCheckerThreshold: threshold,
    byMethod: countBy(list, (p) => p.method),
    olderThan24h: list.filter((p) => Date.now() - new Date(p.submittedAt).getTime() > 86_400_000).length,
    pendingSellBacks: sells.length,
    items: list
      .slice()
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
      .slice(0, limit)
      .map((p) => ({ id: p.id, orderId: p.orderId, method: p.method, amount: p.amount, submittedAt: p.submittedAt, reference: p.reference ? 'provided' : 'missing', path: `/admin/payments/${p.id}` })),
  };
}

export function leadFunnel() {
  const f = safe(() => selectLeadFunnel(getState()), undefined);
  if (!f) return undefined;
  return {
    total: f.total,
    conversionPct: round(f.conversionPct),
    byStage: f.byStage,
    bySource: f.bySource,
    byUtmSource: f.byUtmSource,
    recent: f.recent.slice(0, 8).map((l) => ({ id: l.id, name: l.name, source: l.source, stage: l.stage, interest: l.interest, createdAt: l.createdAt.slice(0, 10), path: `/admin/leads/${l.id}` })),
  };
}

/** Computed series for the admin "financial analysis" tool. */
export function financialAnalysis(propertyId?: string, days = 180) {
  const s = getState();
  const props = propertyId ? [safe(() => selectProperty(s, propertyId), undefined)].filter((p): p is Property => !!p) : safe(() => selectProperties(s), []);
  if (props.length === 0) return { error: 'No matching property' };
  const perProperty = props.map((p) => {
    const series = safe(() => selectPriceSeries(s, p.id, days), []);
    const first = series[0]?.sell ?? p.sharePrice;
    const last = series[series.length - 1]?.sell ?? p.sharePrice;
    const lots = Object.values(s.lots).filter((l) => l.propertyId === p.id && l.status !== 'sold');
    const heldShares = lots.reduce((a, l) => a + l.shares, 0);
    const investors = new Set(lots.map((l) => l.userId)).size;
    const buys = Object.values(s.orders).filter((o) => o.side === 'buy' && o.status === 'confirmed' && o.lines.some((ln) => ln.propertyId === p.id));
    const sells = Object.values(s.orders).filter((o) => o.side === 'sell' && o.status === 'confirmed' && o.lines.some((ln) => ln.propertyId === p.id));
    const monthly = monthlyVolume(buys, sells, p.id);
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      status: p.status,
      sharePrice: p.sharePrice,
      buyBackPrice: p.buyBackPrice,
      spreadPct: p.sharePrice ? round(((p.sharePrice - p.buyBackPrice) / p.sharePrice) * 100) : 0,
      priceChangePct: first ? round(((last - first) / first) * 100) : 0,
      periodDays: days,
      annualisedPct: first && series.length > 1 ? round((((last - first) / first) * 365) / Math.max(1, daysSpan(series))) : 0,
      soldPct: p.totalShares ? round(((p.totalShares - p.sharesAvailable) / p.totalShares) * 100) : 0,
      sharesAvailable: p.sharesAvailable,
      heldShares,
      investors,
      aum: heldShares * p.buyBackPrice,
      constructionPct: safe(() => selectProgress(p), 0),
      valuation: p.valuation,
      tradingFrozen: p.tradingFrozen,
      priceSeries: downsample(series.map((pt) => ({ date: pt.date.slice(0, 10), sell: pt.sell, buyBack: pt.buyBack })), 30),
      monthlyVolume: monthly,
    };
  });
  const totals = {
    aum: perProperty.reduce((a, p) => a + p.aum, 0),
    properties: perProperty.length,
    averagePriceChangePct: round(perProperty.reduce((a, p) => a + p.priceChangePct, 0) / perProperty.length),
  };
  return { asOf: new Date().toISOString().slice(0, 10), currency: 'BDT', totals, perProperty, note: 'Historical figures; past price movement is not a guarantee of future value.' };
}

function monthlyVolume(buys: PlatformState['orders'][string][], sells: PlatformState['orders'][string][], propertyId: ID) {
  const map = new Map<string, { month: string; buyAmount: number; sellAmount: number; buyShares: number; sellShares: number }>();
  const add = (o: PlatformState['orders'][string], side: 'buy' | 'sell') => {
    const m = o.updatedAt.slice(0, 7);
    let row = map.get(m);
    if (!row) {
      row = { month: m, buyAmount: 0, sellAmount: 0, buyShares: 0, sellShares: 0 };
      map.set(m, row);
    }
    for (const ln of o.lines) {
      if (ln.propertyId !== propertyId) continue;
      if (side === 'buy') {
        row.buyAmount += ln.shares * ln.unitPrice;
        row.buyShares += ln.shares;
      } else {
        row.sellAmount += ln.shares * ln.unitPrice;
        row.sellShares += ln.shares;
      }
    }
  };
  buys.forEach((o) => add(o, 'buy'));
  sells.forEach((o) => add(o, 'sell'));
  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
}

function daysSpan(series: { date: string }[]): number {
  if (series.length < 2) return 1;
  return Math.max(1, (new Date(series[series.length - 1].date).getTime() - new Date(series[0].date).getTime()) / 86_400_000);
}

// ---------- reports ----------

export function draftReport(kind: ReportKind, userId: ID | undefined, periodFrom: string, periodTo: string) {
  const s = getState();
  const data = safe(() => buildReportData(s, kind, userId, periodFrom, periodTo), undefined);
  if (!data) return { error: 'Report data unavailable' };
  return {
    kind: data.kind,
    title: data.title,
    periodFrom: data.periodFrom,
    periodTo: data.periodTo,
    columns: data.columns,
    rowCount: data.rows.length,
    rows: data.rows.slice(0, 40),
    totals: data.totals,
    summary: data.summary,
    currency: 'BDT',
  };
}

// ---------- leads ----------

export interface CreateLeadArgs {
  name: string;
  phone: string;
  email?: string;
  interest?: Lead['interest'];
  note?: string;
  propertyId?: ID;
  source: LeadSource;
  transcript?: string;
  lang?: 'en' | 'bn';
}

export function createLead(args: CreateLeadArgs): { ok: true; leadId: ID; name: string } | { ok: false; error: string } {
  try {
    const property = args.propertyId ? findProperty(args.propertyId) : undefined;
    const res = leadActions.createLead({
      name: args.name,
      phone: args.phone,
      email: args.email,
      interest: args.interest,
      propertyId: property?.id,
      source: args.source,
      message: args.note,
      transcript: args.transcript,
      lang: args.lang,
      utm: { source: args.source, medium: 'ai' },
    });
    if (res.ok) return { ok: true, leadId: res.data.id, name: res.data.name };
    return { ok: false, error: res.error };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Lead could not be saved' };
  }
}

// ---------- helpers ----------

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (e) {
    if (import.meta.env?.DEV) console.warn('[ai/dataBridge]', e);
    return fallback;
  }
}

function round(n: number, d = 1): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function countBy<T>(list: T[], key: (x: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of list) out[key(x)] = (out[key(x)] ?? 0) + 1;
  return out;
}
