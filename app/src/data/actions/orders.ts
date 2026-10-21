// Cart and buy orders: add/update, checkout -> pending_payment, cancel within cool-off.

import { coolOffExpiry, currentShareRules, isWithinCoolOff, orderFee, settingsOf } from '../rules.ts';
import { canTrade, selectCart } from '../selectors.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Money, Order, OrderLine, PlatformState, Property } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';

export interface OrderPreviewLine extends OrderLine {
  property: Property;
  lineTotal: Money;
}

export interface OrderPreview {
  lines: OrderPreviewLine[];
  subtotal: Money;
  fees: Money;
  feePct: number;
  total: Money;
  warnings: string[];
}

/** Price a set of lines at today's management sell price with fees (pure). */
export function previewLines(s: PlatformState, lines: OrderLine[]): OrderPreview {
  const settings = settingsOf(s);
  const warnings: string[] = [];
  const out: OrderPreviewLine[] = [];
  for (const l of lines) {
    const property = s.properties[l.propertyId];
    if (!property) continue;
    const unitPrice = property.sharePrice;
    if (property.tradingFrozen) warnings.push(`${property.name}: trading is paused.`);
    if (l.shares > property.sharesAvailable) warnings.push(`${property.name}: only ${property.sharesAvailable} shares available.`);
    if (l.shares < property.minShares) warnings.push(`${property.name}: minimum ${property.minShares} shares.`);
    out.push({ ...l, unitPrice, property, lineTotal: unitPrice * l.shares });
  }
  const subtotal = out.reduce((a, l) => a + l.lineTotal, 0);
  const fees = orderFee(subtotal, settings);
  return { lines: out, subtotal, fees, feePct: settings.orderFeePct, total: subtotal + fees, warnings };
}

export interface CapInfo {
  /** Shares in active lots. */
  held: number;
  /** Shares in buy orders awaiting payment / verification. */
  pending: number;
  /** Per-investor cap: min(property.maxSharesPerInvestor, rules.maxSharesPerInvestorPct of total). */
  cap: number;
  remaining: number;
}

/** Shares already held or pending for a property, against the per-investor cap (pure). */
export function holdingsCap(s: PlatformState, userId: ID | undefined, property: Property): CapInfo {
  const rules = currentShareRules(s);
  const capByPct = Math.floor((property.totalShares * rules.maxSharesPerInvestorPct) / 100);
  const cap = Math.min(property.maxSharesPerInvestor, capByPct);
  let held = 0;
  let pending = 0;
  if (userId) {
    for (const l of Object.values(s.lots)) if (l.userId === userId && l.propertyId === property.id && l.status !== 'sold') held += l.shares;
    for (const o of Object.values(s.orders)) {
      if (o.userId !== userId || o.side !== 'buy' || (o.status !== 'pending_payment' && o.status !== 'verifying')) continue;
      for (const line of o.lines) if (line.propertyId === property.id) pending += line.shares;
    }
  }
  return { held, pending, cap, remaining: Math.max(0, cap - held - pending) };
}

function heldShares(s: PlatformState, userId: ID, propertyId: ID): number {
  const p = s.properties[propertyId];
  if (!p) return 0;
  const c = holdingsCap(s, userId, p);
  return c.held + c.pending;
}

function repriceCart(tx: Tx, order: Order): Order {
  const preview = previewLines(tx.s, order.lines);
  const next: Order = {
    ...order,
    lines: preview.lines.map(({ propertyId, shares, unitPrice }) => ({ propertyId, shares, unitPrice })),
    subtotal: preview.subtotal,
    fees: preview.fees,
    penalties: 0,
    total: preview.total,
    updatedAt: tx.now,
  };
  tx.put('orders', next);
  return next;
}

function getOrCreateCart(tx: Tx, userId: ID): Order {
  const existing = selectCart(tx.s, userId);
  if (existing) return existing;
  const cart: Order = { id: tx.id('ord'), userId, side: 'buy', lines: [], subtotal: 0, fees: 0, penalties: 0, total: 0, status: 'cart', createdAt: tx.now, updatedAt: tx.now };
  tx.put('orders', cart);
  return cart;
}

function validateLine(tx: Tx, userId: ID, property: Property, shares: number, existingInCart: number): void {
  if (property.tradingFrozen) tx.fail('FROZEN', `${property.name}: trading is paused by management.`);
  if (property.status === 'sold_out') tx.fail('SOLD_OUT', `${property.name} is sold out.`);
  if (!Number.isInteger(shares) || shares <= 0) tx.fail('INVALID_QTY', 'Enter a whole number of shares.');
  if (shares < property.minShares) tx.fail('MIN_SHARES', `Minimum ${property.minShares} shares for ${property.name}.`);
  if (shares > property.sharesAvailable) tx.fail('INSUFFICIENT', `Only ${property.sharesAvailable} shares of ${property.name} are available.`);
  const { cap } = holdingsCap(tx.s, userId, property);
  const held = heldShares(tx.s, userId, property.id) - existingInCart;
  if (held + shares > cap) tx.fail('CAP', `Holding cap for ${property.name} is ${cap} shares per investor (you hold or have pending ${held}).`);
}

/** Add shares of a property to the user's cart (merges with an existing line). */
export function addToCart(userId: ID, propertyId: ID, shares: number): Result<Order> {
  return runTx(
    'cart.add',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!canTrade(u)) tx.fail('KYC_REQUIRED', 'Complete KYC and wait for approval before buying shares.');
      const property = tx.s.properties[propertyId];
      if (!property) tx.fail('NOT_FOUND', 'Property not found.');
      const cart = getOrCreateCart(tx, userId);
      const existing = cart.lines.find((l) => l.propertyId === propertyId);
      const qty = (existing?.shares ?? 0) + shares;
      validateLine(tx, userId, property, qty, 0);
      const lines = existing ? cart.lines.map((l) => (l.propertyId === propertyId ? { ...l, shares: qty } : l)) : [...cart.lines, { propertyId, shares, unitPrice: property.sharePrice }];
      return repriceCart(tx, { ...cart, lines });
    },
    { targetId: userId },
  );
}

/** Set a cart line quantity (0 removes it). */
export function updateCartLine(userId: ID, propertyId: ID, shares: number): Result<Order> {
  return runTx(
    'cart.update',
    (tx: Tx) => {
      requireUser(tx, userId);
      const cart = getOrCreateCart(tx, userId);
      if (shares <= 0) return repriceCart(tx, { ...cart, lines: cart.lines.filter((l) => l.propertyId !== propertyId) });
      const property = tx.s.properties[propertyId];
      if (!property) tx.fail('NOT_FOUND', 'Property not found.');
      validateLine(tx, userId, property, shares, 0);
      const exists = cart.lines.some((l) => l.propertyId === propertyId);
      const lines = exists ? cart.lines.map((l) => (l.propertyId === propertyId ? { ...l, shares } : l)) : [...cart.lines, { propertyId, shares, unitPrice: property.sharePrice }];
      return repriceCart(tx, { ...cart, lines });
    },
    { targetId: userId },
  );
}

export function clearCart(userId: ID): Result<void> {
  return runTx(
    'cart.clear',
    (tx: Tx) => {
      const cart = selectCart(tx.s, userId);
      if (cart) tx.del('orders', cart.id);
    },
    { targetId: userId },
  );
}

export interface CheckoutResult {
  order: Order;
  coolOffUntil: string;
}

/** Convert the cart into an order awaiting payment; reserves the shares. */
export function checkout(userId: ID): Result<CheckoutResult> {
  return runTx(
    'order.checkout',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!canTrade(u)) tx.fail('KYC_REQUIRED', 'Complete KYC and wait for approval before buying shares.');
      const cart = selectCart(tx.s, userId);
      if (!cart || cart.lines.length === 0) tx.fail('EMPTY_CART', 'Your cart is empty.');
      for (const l of cart.lines) {
        const property = tx.s.properties[l.propertyId];
        if (!property) tx.fail('NOT_FOUND', 'Property not found.');
        validateLine(tx, userId, property, l.shares, l.shares);
      }
      const priced = repriceCart(tx, cart);
      // reserve
      for (const l of priced.lines) {
        const p = tx.s.properties[l.propertyId];
        tx.patch('properties', l.propertyId, { sharesAvailable: p.sharesAvailable - l.shares });
      }
      const order: Order = { ...priced, status: 'pending_payment', createdAt: tx.now, updatedAt: tx.now };
      tx.put('orders', order);
      return { order, coolOffUntil: coolOffExpiry(tx.now, currentShareRules(tx.s)) };
    },
    { targetId: userId },
  );
}

function releaseReservation(tx: Tx, order: Order): void {
  if (order.side !== 'buy') return;
  for (const l of order.lines) {
    const p = tx.s.properties[l.propertyId];
    if (p) tx.patch('properties', l.propertyId, { sharesAvailable: Math.min(p.totalShares, p.sharesAvailable + l.shares) });
  }
}

/** Investor cancels a pending order (before payment, within the cool-off window). */
export function cancelOrder(userId: ID, orderId: ID, reason?: string): Result<Order> {
  return runTx(
    'order.cancel',
    (tx: Tx) => {
      requireUser(tx, userId);
      const o = tx.s.orders[orderId];
      if (!o || o.userId !== userId) tx.fail('NOT_FOUND', 'Order not found.');
      if (o.status !== 'pending_payment') tx.fail('INVALID_STATE', o.status === 'verifying' ? 'A payment is already submitted; contact support to cancel.' : `Order is ${o.status}.`);
      const rules = currentShareRules(tx.s);
      if (!isWithinCoolOff(o.createdAt, tx.now, rules)) tx.fail('COOL_OFF_EXPIRED', `The ${rules.coolOffHours}-hour cancellation window has passed; contact support.`);
      releaseReservation(tx, o);
      return tx.patch('orders', orderId, { status: 'cancelled', updatedAt: tx.now, adminNote: reason });
    },
    { targetId: orderId },
  );
}

/** Admin cancels/rejects an order (e.g. stale pending payment); releases reserved shares. */
export function adminCancelOrder(actorId: ID, orderId: ID, note: string): Result<Order> {
  return runTx(
    'order.admin_cancel',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const o = tx.s.orders[orderId];
      if (!o) tx.fail('NOT_FOUND', 'Order not found.');
      if (o.status === 'confirmed' || o.status === 'cancelled' || o.status === 'rejected') tx.fail('INVALID_STATE', `Order is already ${o.status}.`);
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required.');
      releaseReservation(tx, o);
      const next = tx.patch('orders', orderId, { status: 'rejected', updatedAt: tx.now, adminNote: note, approvedBy: actorId });
      if (o.paymentId && tx.s.payments[o.paymentId]?.status === 'awaiting_verification') tx.patch('payments', o.paymentId, { status: 'rejected', verifiedAt: tx.now, verifiedBy: actorId, note });
      audit.log(tx, { actorId, action: 'order.reject', targetType: 'order', targetId: orderId, before: { status: o.status }, after: { status: 'rejected' }, note });
      return next;
    },
    { actorId, targetId: orderId },
  );
}

/** Expire stale pending orders (no payment after N hours). Engine/admin housekeeping. */
export function expireStaleOrders(actorId: ID, olderThanHours = 72): Result<number> {
  return runTx(
    'order.expire',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      let n = 0;
      const cutoff = tx.nowMs - olderThanHours * 3_600_000;
      for (const o of Object.values(tx.s.orders)) {
        if (o.status === 'pending_payment' && new Date(o.createdAt).getTime() < cutoff) {
          releaseReservation(tx, o);
          tx.patch('orders', o.id, { status: 'cancelled', updatedAt: tx.now, adminNote: 'Expired: no payment received.' });
          n++;
        }
      }
      if (n) audit.log(tx, { actorId, action: 'order.expire', targetType: 'orders', targetId: 'batch', after: { count: n } });
      return n;
    },
    { actorId },
  );
}
