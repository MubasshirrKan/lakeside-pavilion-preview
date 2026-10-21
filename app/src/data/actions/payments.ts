// Payments: investor submits (method + reference or slip); finance verifies or
// rejects, with maker-checker above the configurable threshold.

import { events } from '../../lib/events.ts';
import { money } from '../format.ts';
import { needsChecker, settingsOf } from '../rules.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Order, Payment, PaymentMethod } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { qualifyReferralOnPayment } from './affiliate.ts';
import { notify } from './notifications.ts';
import { confirmBuyOrder } from './trading.ts';

export const PAYMENT_METHOD_INFO: Record<PaymentMethod, { label: string; labelBn: string; group: 'mfs' | 'gateway' | 'bank' | 'offline'; needs: 'reference' | 'slip' | 'either'; hint: string; maxPerTxn?: number }> = {
  bkash: { label: 'bKash', labelBn: 'বিকাশ', group: 'mfs', needs: 'reference', hint: 'Send Money to 01711-000000 (Lakeside Pavilion Ltd) and enter the TrxID.', maxPerTxn: 50_000 },
  nagad: { label: 'Nagad', labelBn: 'নগদ', group: 'mfs', needs: 'reference', hint: 'Send Money to 01711-000000 and enter the Nagad transaction ID.', maxPerTxn: 50_000 },
  rocket: { label: 'Rocket', labelBn: 'রকেট', group: 'mfs', needs: 'reference', hint: 'Send to 017110000001 and enter the TxnID.', maxPerTxn: 50_000 },
  upay: { label: 'Upay', labelBn: 'উপায়', group: 'mfs', needs: 'reference', hint: 'Send to 01711-000000 and enter the transaction ID.', maxPerTxn: 50_000 },
  card: { label: 'Card (SSLCommerz)', labelBn: 'কার্ড', group: 'gateway', needs: 'reference', hint: 'Pay by Visa/Mastercard/Amex through the gateway; the gateway reference is filled automatically.' },
  netbanking: { label: 'Net banking (NPSB)', labelBn: 'নেট ব্যাংকিং', group: 'gateway', needs: 'reference', hint: 'Pay from your internet banking through the gateway.' },
  bank_transfer: { label: 'Bank transfer (BEFTN / RTGS)', labelBn: 'ব্যাংক ট্রান্সফার', group: 'bank', needs: 'either', hint: 'Transfer to Lakeside Pavilion Ltd, BRAC Bank, A/C 1501-2034-5678-901, Gulshan branch, routing 060261726. Enter the reference or upload the advice.' },
  deposit_slip: { label: 'Cash deposit slip', labelBn: 'ডিপোজিট স্লিপ', group: 'offline', needs: 'slip', hint: 'Deposit at any BRAC Bank branch and upload a clear photo of the slip.' },
  pay_order: { label: 'Pay order / cheque', labelBn: 'পে অর্ডার / চেক', group: 'offline', needs: 'either', hint: 'Pay order in favour of Lakeside Pavilion Ltd; enter the instrument number or upload a photo.' },
  cash_office: { label: 'Cash at sales office', labelBn: 'অফিসে নগদ', group: 'offline', needs: 'reference', hint: 'Pay at the Purbachal sales lounge and enter the receipt number.' },
};

export interface SubmitPaymentInput {
  method: PaymentMethod;
  reference?: string;
  slipDataUrl?: string;
  note?: string;
}

/** Investor submits a payment for a pending order. The order moves to verifying. */
export function submitPayment(userId: ID, orderId: ID, input: SubmitPaymentInput): Result<{ payment: Payment; order: Order }> {
  return runTx(
    'payment.submit',
    (tx: Tx) => {
      requireUser(tx, userId);
      const o = tx.s.orders[orderId];
      if (!o || o.userId !== userId) tx.fail('NOT_FOUND', 'Order not found.');
      if (o.side !== 'buy') tx.fail('INVALID_STATE', 'Sell orders are settled by management.');
      if (o.status !== 'pending_payment') tx.fail('INVALID_STATE', o.status === 'verifying' ? 'A payment is already awaiting verification.' : `Order is ${o.status}.`);
      const info = PAYMENT_METHOD_INFO[input.method];
      if (!info) tx.fail('INVALID_METHOD', 'Unknown payment method.');
      const ref = input.reference?.trim();
      if (info.needs === 'reference' && !ref) tx.fail('REFERENCE_REQUIRED', `Enter the ${info.label} transaction reference.`);
      if (info.needs === 'slip' && !input.slipDataUrl) tx.fail('SLIP_REQUIRED', 'Upload a photo of the deposit slip.');
      if (info.needs === 'either' && !ref && !input.slipDataUrl) tx.fail('PROOF_REQUIRED', 'Enter a reference or upload proof of payment.');
      if (input.slipDataUrl && input.slipDataUrl.length > 600_000) tx.fail('TOO_LARGE', 'Please upload an image under 450 KB.');
      if (info.maxPerTxn && o.total > info.maxPerTxn * 20) tx.fail('LIMIT', `${info.label} is for smaller purchases; use bank transfer, pay order or RTGS for this amount.`);
      if (ref && Object.values(tx.s.payments).some((p) => p.reference === ref && p.method === input.method && p.status !== 'rejected')) tx.fail('DUPLICATE_REFERENCE', 'This transaction reference was already used.');

      const settings = settingsOf(tx.s);
      const payment: Payment = {
        id: tx.id('pay'),
        orderId,
        userId,
        method: input.method,
        amount: o.total,
        reference: ref,
        slipDataUrl: input.slipDataUrl,
        status: 'awaiting_verification',
        submittedAt: tx.now,
        note: input.method === 'cash_office' && o.total >= settings.cashReportThreshold ? 'Cash at or above the reporting threshold: file a cash transaction report.' : input.note,
      };
      tx.put('payments', payment);
      const order = tx.patch('orders', orderId, { status: 'verifying', paymentId: payment.id, updatedAt: tx.now });
      notify(tx, userId, 'payment_received', { amount: money(o.total), method: info.label, orderId });
      tx.defer(() => events.emit('live', { type: 'payment_submitted', paymentId: payment.id }));
      return { payment, order };
    },
    { targetId: orderId },
  );
}

export interface VerifyResult {
  payment: Payment;
  order?: Order;
  /** True when the maker approved but a second admin (checker) must confirm. */
  awaitingChecker: boolean;
}

function settle(tx: Tx, actorId: ID, payment: Payment, note?: string): VerifyResult {
  const verified = tx.patch('payments', payment.id, { status: 'verified', verifiedAt: tx.now, verifiedBy: payment.verifiedBy ?? actorId, note: note ?? payment.note });
  const order = tx.s.orders[payment.orderId];
  let confirmed: Order | undefined;
  if (order && order.status === 'verifying' && order.side === 'buy') {
    confirmed = confirmBuyOrder(tx, order, actorId);
    notify(tx, payment.userId, 'payment_verified', { amount: money(payment.amount), orderId: order.id });
    qualifyReferralOnPayment(tx, payment.userId, confirmed, actorId);
  }
  return { payment: verified, order: confirmed, awaitingChecker: false };
}

/**
 * Verify a payment. Below the threshold one finance admin verifies and the order is
 * confirmed (lots created). At/above the threshold the first admin is the maker; a
 * different admin must call verifyPayment again as the checker.
 */
export function verifyPayment(actorId: ID, paymentId: ID, note?: string): Result<VerifyResult> {
  return runTx(
    'payment.verify',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const p = tx.s.payments[paymentId];
      if (!p) tx.fail('NOT_FOUND', 'Payment not found.');
      if (p.status !== 'awaiting_verification') tx.fail('INVALID_STATE', `Payment is already ${p.status}.`);
      const threshold = settingsOf(tx.s).makerCheckerThreshold;
      if (needsChecker(p.amount, threshold)) {
        if (!p.verifiedBy) {
          const maker = tx.patch('payments', paymentId, { verifiedBy: actorId, note: note ?? `Maker approved; awaiting checker (amount at or above ${money(threshold)}).` });
          audit.log(tx, { actorId, action: 'payment.verify.maker', targetType: 'payment', targetId: paymentId, after: { amount: p.amount, method: p.method }, note });
          return { payment: maker, awaitingChecker: true };
        }
        if (p.verifiedBy === actorId) tx.fail('SAME_ACTOR', 'A different admin must check this payment (maker-checker).');
        requireStaff(tx, actorId, 'payments.check');
        tx.patch('payments', paymentId, { checkedBy: actorId });
        const result = settle(tx, actorId, { ...p, checkedBy: actorId }, note);
        audit.log(tx, { actorId, action: 'payment.verify.checker', targetType: 'payment', targetId: paymentId, after: { amount: p.amount, method: p.method, maker: p.verifiedBy }, note });
        return result;
      }
      const result = settle(tx, actorId, p, note);
      audit.log(tx, { actorId, action: 'payment.verify', targetType: 'payment', targetId: paymentId, after: { amount: p.amount, method: p.method, reference: p.reference }, note });
      return result;
    },
    { actorId, targetId: paymentId },
  );
}

/** Reject a payment; the order is rejected and reserved shares are released. */
export function rejectPayment(actorId: ID, paymentId: ID, note: string): Result<Payment> {
  return runTx(
    'payment.reject',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const p = tx.s.payments[paymentId];
      if (!p) tx.fail('NOT_FOUND', 'Payment not found.');
      if (p.status !== 'awaiting_verification') tx.fail('INVALID_STATE', `Payment is already ${p.status}.`);
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason for rejection; the investor will see it.');
      const next = tx.patch('payments', paymentId, { status: 'rejected', verifiedAt: tx.now, verifiedBy: actorId, note });
      const o = tx.s.orders[p.orderId];
      if (o && o.status === 'verifying') {
        for (const l of o.lines) {
          const prop = tx.s.properties[l.propertyId];
          if (prop) tx.patch('properties', l.propertyId, { sharesAvailable: Math.min(prop.totalShares, prop.sharesAvailable + l.shares) });
        }
        tx.patch('orders', o.id, { status: 'rejected', updatedAt: tx.now, adminNote: note, approvedBy: actorId });
      }
      audit.log(tx, { actorId, action: 'payment.reject', targetType: 'payment', targetId: paymentId, after: { amount: p.amount, method: p.method }, note });
      notify(tx, p.userId, 'payment_rejected', { orderId: p.orderId, note });
      return next;
    },
    { actorId, targetId: paymentId },
  );
}

export function refundPayment(actorId: ID, paymentId: ID, note: string): Result<Payment> {
  return runTx(
    'payment.refund',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const p = tx.s.payments[paymentId];
      if (!p) tx.fail('NOT_FOUND', 'Payment not found.');
      if (p.status !== 'verified') tx.fail('INVALID_STATE', 'Only verified payments can be refunded.');
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required.');
      const next = tx.patch('payments', paymentId, { status: 'refunded', note });
      audit.log(tx, { actorId, action: 'payment.refund', targetType: 'payment', targetId: paymentId, after: { amount: p.amount }, note });
      return next;
    },
    { actorId, targetId: paymentId },
  );
}
