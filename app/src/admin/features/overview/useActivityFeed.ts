// Live activity feed for the console overview: seeded from recent state, then
// appended from engine events (trades, KYC submissions, payments awaiting
// verification).

import { useEffect, useMemo, useState } from 'react';
import { events, getState, type ID, type ISODate, type LiveEvent, type PlatformState } from '@/data';

export interface FeedItem {
  id: string;
  kind: 'trade_buy' | 'trade_sell' | 'kyc' | 'payment';
  at: ISODate;
  /** Identifiers resolved to labels at render time so language switches apply. */
  propertyId?: ID;
  userId?: ID;
  paymentId?: ID;
  shares?: number;
  amount?: number;
  display?: string;
  href: string;
}

const MAX = 40;

function fromLive(e: LiveEvent, s: PlatformState): FeedItem | null {
  switch (e.type) {
    case 'trade':
      return { id: e.trade.id, kind: e.trade.side === 'buy' ? 'trade_buy' : 'trade_sell', at: e.trade.at, propertyId: e.trade.propertyId, shares: e.trade.shares, amount: e.trade.shares * e.trade.unitPrice, display: e.trade.investorDisplay, href: '/admin/trades' };
    case 'kyc_submitted':
      return { id: `kyc-${e.userId}-${Date.now()}`, kind: 'kyc', at: new Date().toISOString(), userId: e.userId, href: `/admin/kyc/${e.userId}` };
    case 'payment_submitted': {
      const p = s.payments[e.paymentId];
      return { id: `pay-${e.paymentId}`, kind: 'payment', at: p?.submittedAt ?? new Date().toISOString(), paymentId: e.paymentId, userId: p?.userId, amount: p?.amount, href: `/admin/payments/${e.paymentId}` };
    }
    default:
      return null;
  }
}

function seedFeed(s: PlatformState): FeedItem[] {
  const items: FeedItem[] = [];
  for (const tr of s.trades.slice(0, 12)) items.push({ id: tr.id, kind: tr.side === 'buy' ? 'trade_buy' : 'trade_sell', at: tr.at, propertyId: tr.propertyId, shares: tr.shares, amount: tr.shares * tr.unitPrice, display: tr.investorDisplay, href: '/admin/trades' });
  const pays = Object.values(s.payments).filter((p) => p.status === 'awaiting_verification').sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 8);
  for (const p of pays) items.push({ id: `pay-${p.id}`, kind: 'payment', at: p.submittedAt, paymentId: p.id, userId: p.userId, amount: p.amount, href: `/admin/payments/${p.id}` });
  const kycs = Object.values(s.users).filter((u) => u.kyc.status === 'submitted' && u.kyc.submittedAt).sort((a, b) => (b.kyc.submittedAt ?? '').localeCompare(a.kyc.submittedAt ?? '')).slice(0, 8);
  for (const u of kycs) items.push({ id: `kyc-${u.id}`, kind: 'kyc', at: u.kyc.submittedAt!, userId: u.id, href: `/admin/kyc/${u.id}` });
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX);
}

export function useActivityFeed(s: PlatformState): FeedItem[] {
  const initial = useMemo(() => seedFeed(s), []); // eslint-disable-line react-hooks/exhaustive-deps -- seed once
  const [live, setLive] = useState<FeedItem[]>([]);
  useEffect(() => {
    const off = events.on('live', (e) => {
      const item = fromLive(e, getState());
      if (item) setLive((prev) => [item, ...prev.filter((x) => x.id !== item.id)].slice(0, MAX));
    });
    return off;
  }, []);
  return useMemo(() => {
    const seen = new Set<string>();
    const out: FeedItem[] = [];
    for (const it of [...live, ...initial]) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
      if (out.length >= MAX) break;
    }
    return out;
  }, [live, initial]);
}
