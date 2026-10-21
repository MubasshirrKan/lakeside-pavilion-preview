// Live event engine. Every 2-6 s (scaled by speed) it emits one event: a price
// tick, an anonymised trade, a news line, a KYC submission or payment awaiting
// verification (so admin queues move), a milestone photo update, or a scheduled
// notice release. Deterministic from the seed per wall-clock hour.

import { events } from '../lib/events.ts';
import { anonymiseName } from './format.ts';
import { mulberry32, type Rng } from './rng.ts';
import { DEFAULT_SHARE_RULES, maturityDate, orderFee, settingsOf } from './rules.ts';
import { PAYMENT_METHODS } from './seed.ts';
import { MILESTONE_PHOTOS, NEWS_POOL } from './seed-content.ts';
import { FEMALE_FIRST, MALE_FIRST, SURNAMES } from './seed-names.ts';
import { getState, runTx, useStore, type Tx } from './store.ts';
import { releaseScheduledNotices } from './actions/community.ts';
import type { LiveEvent, NewsItem, Order, Payment, PricePoint, Trade, User } from './types.ts';

export interface EngineStatus {
  running: boolean;
  speed: number;
  ticks: number;
  lastEventAt?: string;
  lastEvent?: LiveEvent['type'];
}

let timer: ReturnType<typeof setTimeout> | null = null;
let rng: Rng | null = null;
let rngHour = -1;
let speed = 1;
let ticks = 0;
let lastEventAt: string | undefined;
let lastEvent: LiveEvent['type'] | undefined;
let lockRelease: (() => void) | null = null;

const WEIGHTS: readonly (readonly [LiveEvent['type'], number])[] = [
  ['price_tick', 32],
  ['trade', 34],
  ['news', 12],
  ['kyc_submitted', 6],
  ['payment_submitted', 7],
  ['milestone', 5],
  ['notice', 4],
];

function engineRng(): Rng {
  const hour = Math.floor(Date.now() / 3_600_000);
  if (!rng || hour !== rngHour) {
    rng = mulberry32((getState().seed ^ hour) >>> 0);
    rngHour = hour;
  }
  return rng;
}

function round10(n: number): number {
  return Math.round(n / 10) * 10;
}

// ---------- event producers (each runs inside a tx and returns the LiveEvent) ----------

function tickPrice(tx: Tx, r: Rng): LiveEvent | null {
  const props = Object.values(tx.s.properties).filter((p) => !p.tradingFrozen);
  if (!props.length) return null;
  const p = r.pick(props);
  const drift = r.normal(0.00025, 0.0012);
  const sell = Math.max(100, round10(p.sharePrice * (1 + drift)));
  if (sell === p.sharePrice) return null;
  const spread = p.sharePrice ? p.buyBackPrice / p.sharePrice : 0.97;
  const buyBack = round10(sell * spread);
  const hist = [...(tx.s.priceHistory[p.id] ?? [])];
  const point: PricePoint = { date: tx.now, sell, buyBack };
  const today = tx.now.slice(0, 10);
  if (hist.length && hist[hist.length - 1].date.slice(0, 10) === today) hist[hist.length - 1] = point;
  else hist.push(point);
  if (hist.length > 400) hist.splice(0, hist.length - 400);
  tx.setPriceHistory(p.id, hist);
  tx.patch('properties', p.id, { sharePrice: sell, buyBackPrice: buyBack });
  return { type: 'price_tick', propertyId: p.id, sell, buyBack, at: tx.now };
}

function approvedInvestors(tx: Tx): User[] {
  return Object.values(tx.s.users).filter((u) => u.kyc.status === 'approved' && u.registrationStatus === 'approved');
}

function makeTrade(tx: Tx, r: Rng): LiveEvent | null {
  const props = Object.values(tx.s.properties).filter((p) => !p.tradingFrozen && p.sharesAvailable > 50);
  if (!props.length) return null;
  const investors = approvedInvestors(tx);
  if (!investors.length) return null;
  const side: Trade['side'] = r.chance(0.78) ? 'buy' : 'sell';
  const p = r.pick(props);
  const shares = Math.max(p.minShares, Math.round(Math.abs(r.normal(0, 1)) * 15 + p.minShares));
  const u = r.pick(investors);
  const trade: Trade = { id: tx.id('tr'), propertyId: p.id, side, shares, unitPrice: side === 'buy' ? p.sharePrice : p.buyBackPrice, at: tx.now, investorDisplay: anonymiseName(u.name) };
  tx.push('trades', trade, 'start');
  tx.patch('properties', p.id, { sharesAvailable: Math.max(0, Math.min(p.totalShares, p.sharesAvailable + (side === 'buy' ? -shares : shares))) });
  return { type: 'trade', trade };
}

function makeNews(tx: Tx, r: Rng): LiveEvent | null {
  const recent = new Set(tx.s.news.slice(0, 30).map((n) => n.text));
  const pool = NEWS_POOL.filter((l) => !recent.has(l.en));
  const line = r.pick(pool.length ? pool : NEWS_POOL);
  const propertyId = r.chance(0.5) ? r.pick(Object.keys(tx.s.properties)) : undefined;
  const item: NewsItem = { id: tx.id('news'), text: line.en, textBn: line.bn, source: line.source, propertyId, at: tx.now, importance: line.importance ?? 'normal' };
  tx.push('news', item, 'start');
  return { type: 'news', item };
}

function makeKycSubmission(tx: Tx, r: Rng): LiveEvent | null {
  const drafts = Object.values(tx.s.users).filter((u) => u.kyc.status === 'draft' && u.registrationStatus === 'approved');
  let user = drafts.length ? r.pick(drafts) : undefined;
  if (!user) {
    // new registrant arrives
    const gender = r.chance(0.55) ? 'm' : 'f';
    const first = r.pick(gender === 'm' ? MALE_FIRST : FEMALE_FIRST);
    const sur = r.pick(SURNAMES);
    const id = tx.id('u');
    const isNrb = r.chance(0.15);
    user = {
      id,
      role: 'investor',
      name: `${first[0]} ${sur[0]}`,
      nameBn: `${first[1]} ${sur[1]}`,
      email: `${first[0].toLowerCase()}.${sur[0].toLowerCase()}${r.int(10, 999)}@gmail.com`,
      phone: `+8801${r.int(300000000, 999999999)}`,
      country: isNrb ? r.pick(['GB', 'AE', 'US', 'MY', 'IT']) : 'BD',
      isNrb,
      lang: r.chance(0.4) ? 'bn' : 'en',
      currency: isNrb ? 'USD' : 'BDT',
      createdAt: tx.now,
      registrationStatus: 'pending',
      kyc: { level: 0, status: 'draft', idType: isNrb ? 'passport' : 'nid', pep: false, documents: [] },
      referralCode: `${first[0].slice(0, 3).toUpperCase()}${r.int(1000, 9999)}`,
      twoFactor: false,
      leaderboardOptOut: false,
      notificationPrefs: { inApp: true, email: true, sms: true },
    };
    tx.put('users', user);
  }
  const idType = user.kyc.idType;
  const docs = [
    ...(idType === 'nid' ? [{ id: tx.id('kd'), kind: 'nid_front' as const, fileName: 'nid-front.jpg', uploadedAt: tx.now, status: 'pending' as const }, { id: tx.id('kd'), kind: 'nid_back' as const, fileName: 'nid-back.jpg', uploadedAt: tx.now, status: 'pending' as const }] : [{ id: tx.id('kd'), kind: 'passport' as const, fileName: 'passport.jpg', uploadedAt: tx.now, status: 'pending' as const }]),
    { id: tx.id('kd'), kind: 'selfie' as const, fileName: 'selfie.jpg', uploadedAt: tx.now, status: 'pending' as const },
  ];
  tx.patch('users', user.id, {
    kyc: {
      ...user.kyc,
      status: 'submitted',
      submittedAt: tx.now,
      level: 1,
      idNumber: user.kyc.idNumber ?? (idType === 'nid' ? `${r.int(1000000000, 9999999999)}` : `A${r.int(10000000, 99999999)}`),
      dateOfBirth: user.kyc.dateOfBirth ?? new Date(Date.UTC(1965 + r.int(0, 38), r.int(0, 11), r.int(1, 28))).toISOString(),
      termsSignedAt: tx.now,
      documents: docs,
    },
  });
  return { type: 'kyc_submitted', userId: user.id };
}

function makePayment(tx: Tx, r: Rng): LiveEvent | null {
  const investors = approvedInvestors(tx);
  const props = Object.values(tx.s.properties).filter((p) => !p.tradingFrozen && p.sharesAvailable > 100);
  if (!investors.length || !props.length) return null;
  const u = r.pick(investors);
  const p = r.pick(props);
  const shares = Math.max(p.minShares, p.minShares + r.int(2, 40));
  const subtotal = shares * p.sharePrice;
  const fees = orderFee(subtotal, settingsOf(tx.s));
  const order: Order = { id: tx.id('ord'), userId: u.id, side: 'buy', lines: [{ propertyId: p.id, shares, unitPrice: p.sharePrice }], subtotal, fees, penalties: 0, total: subtotal + fees, status: 'verifying', createdAt: tx.now, updatedAt: tx.now };
  const method = r.pick(PAYMENT_METHODS);
  const payment: Payment = { id: tx.id('pay'), orderId: order.id, userId: u.id, method, amount: order.total, reference: method === 'deposit_slip' ? undefined : `${method.slice(0, 2).toUpperCase()}${r.int(10000000, 99999999)}`, slipDataUrl: method === 'deposit_slip' || method === 'pay_order' ? `/uploads/slips/${order.id}.jpg` : undefined, status: 'awaiting_verification', submittedAt: tx.now };
  order.paymentId = payment.id;
  tx.put('orders', order);
  tx.put('payments', payment);
  tx.patch('properties', p.id, { sharesAvailable: p.sharesAvailable - shares });
  void maturityDate; void DEFAULT_SHARE_RULES;
  return { type: 'payment_submitted', paymentId: payment.id };
}

function makeMilestone(tx: Tx, r: Rng): LiveEvent | null {
  const props = Object.values(tx.s.properties).filter((p) => p.status === 'under_construction');
  if (!props.length) return null;
  const p = r.pick(props);
  const idx = p.milestones.findIndex((m) => m.progressPct > 0 && m.progressPct < 100);
  if (idx < 0) return null;
  const m = p.milestones[idx];
  const progressPct = Math.min(100, m.progressPct + r.int(1, 2));
  const withPhoto = r.chance(0.6);
  const next = { ...m, progressPct, completedAt: progressPct === 100 ? tx.now : m.completedAt, photos: withPhoto ? [...m.photos, { url: r.pick(MILESTONE_PHOTOS), caption: `${m.name} — site update`, takenAt: tx.now }].slice(-12) : m.photos };
  tx.patch('properties', p.id, { milestones: p.milestones.map((x, i) => (i === idx ? next : x)) });
  tx.push('news', { id: tx.id('news'), text: `${m.name} at ${progressPct}% on ${p.name}${withPhoto ? ' (new site photo)' : ''}.`, textBn: `${p.nameBn ?? p.name}: ${m.name} ${progressPct}%`, source: 'property_management', propertyId: p.id, at: tx.now, importance: progressPct === 100 ? 'high' : 'low' }, 'start');
  return { type: 'milestone', propertyId: p.id, milestoneId: m.id, progressPct };
}

function makeNotice(tx: Tx): LiveEvent | null {
  const released = releaseScheduledNotices(tx);
  return released.length ? { type: 'notice', notice: released[0] } : null;
}

/** Run one engine step now (also used by the check script). Returns the event or null. */
export function step(now: Date = new Date()): LiveEvent | null {
  const r = engineRng();
  const type = r.weighted(WEIGHTS);
  let produced: LiveEvent | null = null;
  const res = runTx(
    `engine.${type}`,
    (tx) => {
      switch (type) {
        case 'price_tick': return tickPrice(tx, r);
        case 'trade': return makeTrade(tx, r);
        case 'news': return makeNews(tx, r);
        case 'kyc_submitted': return makeKycSubmission(tx, r);
        case 'payment_submitted': return makePayment(tx, r);
        case 'milestone': return makeMilestone(tx, r);
        case 'notice': return makeNotice(tx);
      }
    },
    { now },
  );
  if (res.ok) produced = res.data ?? null;
  ticks++;
  if (produced) {
    lastEventAt = now.toISOString();
    lastEvent = produced.type;
    events.emit('live', produced);
  }
  return produced;
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  const r = engineRng();
  const delay = r.int(2000, 6000) / Math.max(0.1, speed);
  timer = setTimeout(() => {
    timer = null;
    if (!useStore.getState().ready) {
      schedule();
      return;
    }
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    if (!hidden) step();
    schedule();
  }, delay);
}

/**
 * Start the engine. Only one tab runs it (Web Locks when available); other tabs
 * still receive the resulting state through BroadcastChannel + IndexedDB.
 */
export function start(): void {
  if (timer) return;
  const run = () => {
    if (timer) return;
    schedule();
  };
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (locks && typeof locks.request === 'function') {
    void locks.request('lakeside-engine', { ifAvailable: true }, async (lock) => {
      if (!lock) return; // another tab leads
      run();
      await new Promise<void>((resolve) => {
        lockRelease = resolve;
      });
    });
  } else {
    run();
  }
}

export function stop(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (lockRelease) {
    lockRelease();
    lockRelease = null;
  }
}

/** Speed multiplier: 2 = twice as many events. */
export function setSpeed(x: number): void {
  speed = Math.max(0.1, Math.min(50, x || 1));
  if (timer) schedule();
}

export function status(): EngineStatus {
  return { running: !!timer, speed, ticks, lastEventAt, lastEvent };
}

export const engine = { start, stop, setSpeed, step, status };
export default engine;
