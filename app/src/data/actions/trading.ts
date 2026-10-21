// Trading: confirm buys (create lots), sell-back requests with penalty, admin
// approval, hardship overrides.

import { events } from '../../lib/events.ts';
import { anonymiseName, money } from '../format.ts';
import { currentAffiliateRules, currentShareRules, isBuyBackWindowOpen, isWithinClawback, maturityDate, nextBuyBackWindow, penaltyForSale, type BuyBackWindow, type SalePreview } from '../rules.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Lot, Order, PlatformState, Trade } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

/** Inside a transaction: confirm a verified buy order, create lots, update the feed. */
export function confirmBuyOrder(tx: Tx, order: Order, actorId: ID): Order {
  const rules = currentShareRules(tx.s);
  const user = tx.s.users[order.userId];
  for (const line of order.lines) {
    const lot: Lot = {
      id: tx.id('lot'),
      userId: order.userId,
      propertyId: line.propertyId,
      shares: line.shares,
      unitPrice: line.unitPrice,
      purchasedAt: tx.now,
      maturesAt: maturityDate(tx.now, rules),
      status: 'active',
      orderId: order.id,
    };
    tx.put('lots', lot);
    const trade: Trade = { id: tx.id('tr'), propertyId: line.propertyId, side: 'buy', shares: line.shares, unitPrice: line.unitPrice, at: tx.now, investorDisplay: anonymiseName(user?.name ?? 'Investor') };
    tx.push('trades', trade, 'start');
    tx.defer(() => events.emit('live', { type: 'trade', trade }));
    const prop = tx.s.properties[line.propertyId];
    notify(tx, order.userId, 'order_confirmed', { orderId: order.id, shares: String(line.shares), property: prop?.name ?? line.propertyId, maturesAt: lot.maturesAt.slice(0, 10) });
  }
  return tx.patch('orders', order.id, { status: 'confirmed', updatedAt: tx.now, approvedBy: actorId });
}

export interface SellBackPreview extends SalePreview {
  lotId: ID;
  propertyId: ID;
  windowOpen: BuyBackWindow | null;
  nextWindow: BuyBackWindow;
  /** Settlement note shown in the order preview. */
  settlement: string;
}

/** Pure preview of selling back shares from a lot today. */
export function previewSellBack(s: PlatformState, lotId: ID, shares?: number, hardship = false, on: string = new Date().toISOString()): SellBackPreview | undefined {
  const lot = s.lots[lotId];
  const property = lot ? s.properties[lot.propertyId] : undefined;
  if (!lot || !property) return undefined;
  const rules = currentShareRules(s);
  const base = penaltyForSale(lot, property.buyBackPrice, on, rules, shares ?? lot.shares, hardship);
  const windowOpen = isBuyBackWindowOpen(on, rules);
  const nextWindow = nextBuyBackWindow(on, rules);
  return {
    ...base,
    lotId,
    propertyId: property.id,
    windowOpen,
    nextWindow,
    settlement: windowOpen ? `Buy-back window open (${windowOpen.label}); settled in the window batch.` : `Settled after management approval; the next scheduled buy-back window is ${nextWindow.label}.`,
  };
}

export interface SellBackInput {
  shares?: number;
  /** Request a hardship exception for a locked lot (admin must approve). */
  hardship?: boolean;
  reason?: string;
}

/** Investor requests to sell shares back to management. Creates a sell order in `verifying`. */
export function requestSellBack(userId: ID, lotId: ID, input: SellBackInput = {}): Result<{ order: Order; preview: SellBackPreview }> {
  return runTx(
    'sellback.request',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'KYC approval is required to sell shares.');
      const lot = tx.s.lots[lotId];
      if (!lot || lot.userId !== userId) tx.fail('NOT_FOUND', 'Lot not found.');
      if (lot.status !== 'active') tx.fail('INVALID_STATE', lot.status === 'pending_sale' ? 'A sell-back request is already pending for this lot.' : 'This lot is already sold.');
      const property = tx.s.properties[lot.propertyId];
      if (property.tradingFrozen) tx.fail('FROZEN', `${property.name}: trading is paused by management.`);
      const qty = input.shares ?? lot.shares;
      if (!Number.isInteger(qty) || qty <= 0 || qty > lot.shares) tx.fail('INVALID_QTY', `Enter between 1 and ${lot.shares} shares.`);
      const preview = previewSellBack(tx.s, lotId, qty, !!input.hardship, tx.now)!;
      if (!preview.allowed) tx.fail('LOCKED', preview.reason ?? 'This lot is locked.');
      if (input.hardship && !input.reason?.trim()) tx.fail('REASON_REQUIRED', 'Describe the hardship so an admin can review it.');

      // split the lot when selling part of it
      let sellLot = lot;
      if (qty < lot.shares) {
        tx.patch('lots', lot.id, { shares: lot.shares - qty });
        sellLot = { ...lot, id: tx.id('lot'), shares: qty };
        tx.put('lots', sellLot);
      }
      tx.patch('lots', sellLot.id, { status: 'pending_sale' });
      const order: Order = {
        id: tx.id('ord'),
        userId,
        side: 'sell',
        lines: [{ propertyId: lot.propertyId, shares: qty, unitPrice: preview.buyBackPrice, lotId: sellLot.id, penaltyPct: preview.penaltyPct, penaltyAmount: preview.penaltyAmount }],
        subtotal: preview.gross,
        fees: 0,
        penalties: preview.penaltyAmount,
        total: preview.net,
        status: 'verifying',
        createdAt: tx.now,
        updatedAt: tx.now,
        hardshipOverride: preview.requiresHardship ? true : undefined,
        adminNote: input.reason,
      };
      tx.put('orders', order);
      return { order, preview };
    },
    { targetId: lotId },
  );
}

export function cancelSellBack(userId: ID, orderId: ID): Result<Order> {
  return runTx(
    'sellback.cancel',
    (tx: Tx) => {
      requireUser(tx, userId);
      const o = tx.s.orders[orderId];
      if (!o || o.userId !== userId || o.side !== 'sell') tx.fail('NOT_FOUND', 'Request not found.');
      if (o.status !== 'verifying') tx.fail('INVALID_STATE', `Request is ${o.status}.`);
      for (const l of o.lines) if (l.lotId && tx.s.lots[l.lotId]) tx.patch('lots', l.lotId, { status: 'active' });
      return tx.patch('orders', orderId, { status: 'cancelled', updatedAt: tx.now });
    },
    { targetId: orderId },
  );
}

/** Finance approves a sell-back: lot sold, shares return to inventory, proceeds notified. */
export function approveSellBack(actorId: ID, orderId: ID, note?: string): Result<Order> {
  return runTx(
    'sellback.approve',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'trades.approve');
      const o = tx.s.orders[orderId];
      if (!o || o.side !== 'sell') tx.fail('NOT_FOUND', 'Sell-back request not found.');
      if (o.status !== 'verifying') tx.fail('INVALID_STATE', `Request is ${o.status}.`);
      if (o.hardshipOverride && !note?.trim()) tx.fail('NOTE_REQUIRED', 'A hardship override needs a note explaining the approval.');
      const user = tx.s.users[o.userId];
      for (const line of o.lines) {
        if (line.lotId && tx.s.lots[line.lotId]) tx.patch('lots', line.lotId, { status: 'sold' });
        const prop = tx.s.properties[line.propertyId];
        if (prop) tx.patch('properties', line.propertyId, { sharesAvailable: Math.min(prop.totalShares, prop.sharesAvailable + line.shares) });
        const trade: Trade = { id: tx.id('tr'), propertyId: line.propertyId, side: 'sell', shares: line.shares, unitPrice: line.unitPrice, at: tx.now, investorDisplay: anonymiseName(user?.name ?? 'Investor') };
        tx.push('trades', trade, 'start');
        tx.defer(() => events.emit('live', { type: 'trade', trade }));
      }
      const next = tx.patch('orders', orderId, { status: 'confirmed', updatedAt: tx.now, approvedBy: actorId, adminNote: note ?? o.adminNote });

      // affiliate clawback: invitee exits within the clawback period of their first purchase
      const rules = currentAffiliateRules(tx.s);
      for (const r of Object.values(tx.s.referrals)) {
        if (r.inviteeId !== o.userId || r.status !== 'qualified' && r.status !== 'paid' || !r.firstPurchaseOrderId) continue;
        const first = tx.s.orders[r.firstPurchaseOrderId];
        if (first && isWithinClawback(first.updatedAt, tx.now, rules)) {
          tx.patch('referrals', r.id, { status: 'clawed_back' });
          audit.log(tx, { actorId, action: 'affiliate.clawback', targetType: 'referral', targetId: r.id, note: `Invitee sold within ${rules.clawbackOnEarlyExitDays} days of first purchase.` });
        }
      }

      audit.log(tx, { actorId, action: o.hardshipOverride ? 'sellback.approve.hardship' : 'sellback.approve', targetType: 'order', targetId: orderId, after: { total: o.total, penalties: o.penalties }, note });
      const prop = tx.s.properties[o.lines[0].propertyId];
      notify(tx, o.userId, 'sell_back_approved', { shares: String(o.lines.reduce((a, l) => a + l.shares, 0)), property: prop?.name ?? '', amount: money(o.total) });
      return next;
    },
    { actorId, targetId: orderId },
  );
}

export function rejectSellBack(actorId: ID, orderId: ID, note: string): Result<Order> {
  return runTx(
    'sellback.reject',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'trades.approve');
      const o = tx.s.orders[orderId];
      if (!o || o.side !== 'sell') tx.fail('NOT_FOUND', 'Sell-back request not found.');
      if (o.status !== 'verifying') tx.fail('INVALID_STATE', `Request is ${o.status}.`);
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason; the investor will see it.');
      for (const l of o.lines) if (l.lotId && tx.s.lots[l.lotId]) tx.patch('lots', l.lotId, { status: 'active' });
      const next = tx.patch('orders', orderId, { status: 'rejected', updatedAt: tx.now, approvedBy: actorId, adminNote: note });
      audit.log(tx, { actorId, action: 'sellback.reject', targetType: 'order', targetId: orderId, note });
      notify(tx, o.userId, 'payment_rejected', { orderId, note: `Sell-back request declined: ${note}` });
      return next;
    },
    { actorId, targetId: orderId },
  );
}

/**
 * Admin grants a hardship override on a locked lot so the investor can submit a
 * sell-back before the minimum hold period. Records the decision; the investor
 * then calls requestSellBack with hardship: true.
 */
export function grantHardship(actorId: ID, lotId: ID, note: string): Result<Lot> {
  return runTx(
    'hardship.grant',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'trades.approve');
      const lot = tx.s.lots[lotId];
      if (!lot) tx.fail('NOT_FOUND', 'Lot not found.');
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required for hardship decisions.');
      audit.log(tx, { actorId, action: 'hardship.grant', targetType: 'lot', targetId: lotId, note });
      notify(tx, lot.userId, 'broadcast', { title: 'Hardship request approved', body: 'You may now submit an early sell-back for the approved lot from Holdings.' }, { channels: ['in_app', 'email'] });
      return lot;
    },
    { actorId, targetId: lotId },
  );
}
