// Reference-match helper: a simple per-method format check for the transaction
// reference, plus duplicate detection and a compare-against-slip helper.

import type { ID, Payment, PaymentMethod, PlatformState } from '@/data';

export interface ReferenceRule {
  /** Accepted pattern (after trimming / uppercasing). */
  pattern: RegExp;
  /** Human description key suffix under adminA.payments.refFormat.* */
  key: PaymentMethod;
  example: string;
}

export const REFERENCE_RULES: Record<PaymentMethod, ReferenceRule | null> = {
  bkash: { key: 'bkash', pattern: /^[A-Z0-9]{8,12}$/, example: 'BK12345678' },
  nagad: { key: 'nagad', pattern: /^[A-Z0-9]{8,12}$/, example: 'NA12345678' },
  rocket: { key: 'rocket', pattern: /^[A-Z0-9]{8,12}$/, example: 'RO12345678' },
  upay: { key: 'upay', pattern: /^[A-Z0-9]{8,14}$/, example: 'UP12345678' },
  card: { key: 'card', pattern: /^[A-Z0-9-]{8,24}$/, example: 'CA12345678' },
  netbanking: { key: 'netbanking', pattern: /^[A-Z0-9-]{8,24}$/, example: 'NE12345678' },
  bank_transfer: { key: 'bank_transfer', pattern: /^[A-Z0-9/-]{6,24}$/, example: 'BA12345678' },
  deposit_slip: null,
  pay_order: { key: 'pay_order', pattern: /^[A-Z0-9/-]{6,16}$/, example: 'PA12345678' },
  cash_office: { key: 'cash_office', pattern: /^[A-Z0-9/-]{4,16}$/, example: 'CA12345678' },
};

export type ReferenceVerdict = 'valid' | 'invalid' | 'missing' | 'not_required';

export interface ReferenceCheck {
  verdict: ReferenceVerdict;
  normalised: string;
  duplicates: Payment[];
  rule: ReferenceRule | null;
}

export function normaliseReference(ref: string | undefined): string {
  return (ref ?? '').replace(/\s+/g, '').toUpperCase();
}

export function checkReference(s: Pick<PlatformState, 'payments'>, payment: Pick<Payment, 'id' | 'method' | 'reference'>): ReferenceCheck {
  const rule = REFERENCE_RULES[payment.method];
  const normalised = normaliseReference(payment.reference);
  const duplicates = normalised ? Object.values(s.payments).filter((p) => p.id !== payment.id && normaliseReference(p.reference) === normalised && p.status !== 'rejected') : [];
  if (!rule) return { verdict: 'not_required', normalised, duplicates, rule };
  if (!normalised) return { verdict: 'missing', normalised, duplicates, rule };
  return { verdict: rule.pattern.test(normalised) ? 'valid' : 'invalid', normalised, duplicates, rule };
}

/** Compare what the reviewer reads off the slip / statement with the submitted reference. */
export function compareReference(entered: string, submitted: string | undefined): 'match' | 'mismatch' | 'empty' {
  const a = normaliseReference(entered);
  if (!a) return 'empty';
  return a === normaliseReference(submitted) ? 'match' : 'mismatch';
}

/** Shares reserved under a user's pending buy orders for a property (for the KYC summary). */
export function investorExposure(s: Pick<PlatformState, 'lots' | 'orders'>, userId: ID): { activeShares: number; invested: number; pendingOrders: number } {
  let activeShares = 0;
  let invested = 0;
  for (const l of Object.values(s.lots)) {
    if (l.userId !== userId || l.status === 'sold') continue;
    activeShares += l.shares;
    invested += l.shares * l.unitPrice;
  }
  const pendingOrders = Object.values(s.orders).filter((o) => o.userId === userId && (o.status === 'pending_payment' || o.status === 'verifying')).length;
  return { activeShares, invested, pendingOrders };
}
