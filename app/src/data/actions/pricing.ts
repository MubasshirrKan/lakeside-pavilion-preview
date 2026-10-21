// Share pricing and inventory: set sell / buy-back prices, freeze trading,
// issue or retire shares, update valuation.

import { events } from '../../lib/events.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Money, PricePoint, Property } from '../types.ts';
import { audit, requireStaff } from './admin.ts';

export interface SetPriceInput {
  sell: Money;
  /** Defaults to the previous spread applied to the new sell price. */
  buyBack?: Money;
  note?: string;
  /** Allow a move above the 15% daily guard rail (requires a note). */
  override?: boolean;
}

/** Record a new price point for today (replaces an earlier point on the same day). */
export function setPrice(actorId: ID, propertyId: ID, input: SetPriceInput): Result<{ property: Property; point: PricePoint }> {
  return runTx(
    'pricing.set',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'pricing.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      const sell = Math.round(input.sell);
      if (!Number.isFinite(sell) || sell <= 0) tx.fail('INVALID', 'Enter a positive sell price.');
      const spread = p.sharePrice ? p.buyBackPrice / p.sharePrice : 0.97;
      const buyBack = Math.round(input.buyBack ?? sell * spread);
      if (buyBack > sell) tx.fail('INVALID', 'Buy-back price cannot exceed the sell price.');
      if (buyBack < sell * 0.8) tx.fail('INVALID', 'Buy-back price cannot be more than 20% below the sell price.');
      const movePct = p.sharePrice ? Math.abs((sell - p.sharePrice) / p.sharePrice) * 100 : 0;
      if (movePct > 15 && !input.override) tx.fail('GUARD_RAIL', `This is a ${movePct.toFixed(1)}% move; confirm with override and a note.`);
      if (input.override && !input.note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required for an override.');

      const point: PricePoint = { date: tx.now, sell, buyBack };
      const hist = [...(tx.s.priceHistory[propertyId] ?? [])];
      const today = tx.now.slice(0, 10);
      if (hist.length && hist[hist.length - 1].date.slice(0, 10) === today) hist[hist.length - 1] = point;
      else hist.push(point);
      if (hist.length > 400) hist.splice(0, hist.length - 400);
      tx.setPriceHistory(propertyId, hist);
      const property = tx.patch('properties', propertyId, { sharePrice: sell, buyBackPrice: buyBack });
      audit.log(tx, { actorId, action: 'pricing.set', targetType: 'property', targetId: propertyId, before: { sell: p.sharePrice, buyBack: p.buyBackPrice }, after: { sell, buyBack }, note: input.note });
      tx.defer(() => events.emit('live', { type: 'price_tick', propertyId, sell, buyBack, at: point.date }));
      return { property, point };
    },
    { actorId, targetId: propertyId },
  );
}

export function setTradingFrozen(actorId: ID, propertyId: ID, frozen: boolean, note?: string): Result<Property> {
  return runTx(
    'pricing.freeze',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'pricing.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      if (frozen && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason for freezing trading; it appears in the audit log.');
      const next = tx.patch('properties', propertyId, { tradingFrozen: frozen });
      audit.log(tx, { actorId, action: frozen ? 'pricing.freeze' : 'pricing.unfreeze', targetType: 'property', targetId: propertyId, note });
      tx.push('news', { id: tx.id('news'), text: frozen ? `Trading paused on ${p.name}${note ? `: ${note}` : ''}.` : `Trading resumed on ${p.name}.`, textBn: frozen ? `${p.nameBn ?? p.name} এ ট্রেডিং স্থগিত।` : `${p.nameBn ?? p.name} এ ট্রেডিং পুনরায় চালু।`, source: 'admin', propertyId, at: tx.now, importance: 'high' }, 'start');
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function issueShares(actorId: ID, propertyId: ID, count: number, note?: string): Result<Property> {
  return runTx(
    'inventory.issue',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'inventory.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      if (!Number.isInteger(count) || count <= 0) tx.fail('INVALID', 'Enter a positive whole number of shares.');
      const next = tx.patch('properties', propertyId, { totalShares: p.totalShares + count, sharesAvailable: p.sharesAvailable + count });
      audit.log(tx, { actorId, action: 'inventory.issue', targetType: 'property', targetId: propertyId, before: { totalShares: p.totalShares }, after: { totalShares: next.totalShares }, note });
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function retireShares(actorId: ID, propertyId: ID, count: number, note?: string): Result<Property> {
  return runTx(
    'inventory.retire',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'inventory.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      if (!Number.isInteger(count) || count <= 0) tx.fail('INVALID', 'Enter a positive whole number of shares.');
      if (count > p.sharesAvailable) tx.fail('INSUFFICIENT', `Only ${p.sharesAvailable} unsold shares can be retired.`);
      const next = tx.patch('properties', propertyId, { totalShares: p.totalShares - count, sharesAvailable: p.sharesAvailable - count });
      audit.log(tx, { actorId, action: 'inventory.retire', targetType: 'property', targetId: propertyId, before: { totalShares: p.totalShares }, after: { totalShares: next.totalShares }, note });
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function setValuation(actorId: ID, propertyId: ID, valuation: Money, valuationDate?: string, note?: string): Result<Property> {
  return runTx(
    'pricing.valuation',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'pricing.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      if (!(valuation > 0)) tx.fail('INVALID', 'Enter a positive valuation.');
      const next = tx.patch('properties', propertyId, { valuation: Math.round(valuation), valuationDate: valuationDate ?? tx.now });
      audit.log(tx, { actorId, action: 'pricing.valuation', targetType: 'property', targetId: propertyId, before: { valuation: p.valuation }, after: { valuation: next.valuation }, note });
      tx.push('news', { id: tx.id('news'), text: `Independent valuation updated for ${p.name}.`, textBn: `${p.nameBn ?? p.name} এর স্বাধীন মূল্যায়ন হালনাগাদ।`, source: 'market', propertyId, at: tx.now, importance: 'normal' }, 'start');
      return next;
    },
    { actorId, targetId: propertyId },
  );
}
