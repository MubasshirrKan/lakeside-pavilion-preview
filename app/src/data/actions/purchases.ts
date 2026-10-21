// Permanent purchases: book a whole unit, instalment payments, status changes
// (registered / handed over creates the owned unit and the owner role).

import { money } from '../format.ts';
import { addDays, purchaseFeeBreakdown, settingsOf } from '../rules.ts';
import { PAPERWORK_TEMPLATE } from '../seed-content.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import { normaliseUnitLabel, syncUnitForPurchase } from '../units.ts';
import type { ID, Money, OwnedUnit, PaperworkStep, Payment, PaymentMethod, PermanentPurchase } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

export interface BookUnitInput {
  propertyId: ID;
  /** Inventory unit to book; fills unitLabel and price from the unit and marks it booked. */
  unitId?: ID;
  /** Required when no unitId is given. */
  unitLabel?: string;
  price?: Money;
  /** Number of instalments after booking money (default 6, quarterly). */
  installments?: number;
  bookingMoney?: Money;
  firstDueInDays?: number;
}

export function buildPaperworkSteps(tx: Tx, price: Money): PaperworkStep[] {
  const settings = settingsOf(tx.s);
  const f = settings.purchaseFees;
  return PAPERWORK_TEMPLATE.map((t, idx) => {
    let fee = t.feeFixed;
    if (t.feePct !== undefined) {
      // duties step follows the editable settings rates
      const pct = f.stampDutyPct + f.registrationFeePct + f.localGovtTaxPct + f.rajukTransferPct;
      fee = Math.round((price * pct) / 100);
    }
    return {
      id: tx.id('step'),
      order: idx + 1,
      title: t.title,
      titleBn: t.titleBn,
      description: t.description,
      actor: t.actor,
      requiredDocuments: t.requiredDocuments,
      fee,
      feeNote: t.feeNote,
      status: idx === 0 ? 'awaiting_buyer' : 'not_started',
      dueAt: addDays(tx.now, 14 + idx * 30),
      uploads: [],
      notes: [],
    };
  });
}

/** Investor books a whole unit; requires KYC level 2. Creates the paperwork tracker and instalment schedule. */
export function bookUnit(userId: ID, input: BookUnitInput): Result<{ purchase: PermanentPurchase; fees: ReturnType<typeof purchaseFeeBreakdown> }> {
  return runTx(
    'purchase.book',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved' || u.kyc.level < 2) tx.fail('KYC_LEVEL_2', 'Full KYC (level 2) is required for a permanent purchase.');
      const property = tx.s.properties[input.propertyId];
      if (!property) tx.fail('NOT_FOUND', 'Property not found.');
      const unit = input.unitId ? tx.s.units?.[input.unitId] : undefined;
      if (input.unitId && !unit && tx.s.units) tx.fail('NOT_FOUND', 'Unit not found.');
      if (unit && unit.propertyId !== input.propertyId) tx.fail('INVALID', 'Unit does not belong to this property.');
      if (unit && unit.status !== 'available') tx.fail('UNAVAILABLE', 'This unit is already booked.');
      const price = unit?.price ?? input.price ?? 0;
      const unitLabel = (unit?.label ?? input.unitLabel ?? '').trim();
      if (!(price > 0)) tx.fail('INVALID', 'Unit price must be positive.');
      if (!unitLabel) tx.fail('INVALID', 'Choose a unit.');
      const key = normaliseUnitLabel(unitLabel);
      if (Object.values(tx.s.purchases).some((p) => normaliseUnitLabel(p.unitLabel) === key && p.propertyId === input.propertyId && p.status !== 'cancelled')) tx.fail('UNAVAILABLE', 'This unit is already booked.');
      const n = input.installments ?? 6;
      const booking = input.bookingMoney ?? 500_000;
      const per = Math.round((price - booking) / n / 1000) * 1000;
      const installments: PermanentPurchase['installments'] = [];
      for (let k = 0; k < n; k++) installments.push({ dueAt: addDays(tx.now, (input.firstDueInDays ?? 30) + k * 90), amount: k === n - 1 ? price - booking - per * (n - 1) : per });
      const purchase: PermanentPurchase = {
        id: tx.id('pp'),
        userId,
        propertyId: input.propertyId,
        unitLabel,
        price,
        paidToDate: 0,
        installments,
        steps: buildPaperworkSteps(tx, price),
        status: 'booked',
        createdAt: tx.now,
      };
      tx.put('purchases', purchase);
      syncUnitForPurchase(tx, purchase);
      notify(tx, userId, 'broadcast', { title: `Unit booked: ${purchase.unitLabel}`, body: `Your booking for ${property.name} is recorded. Pay the booking money of ${money(booking)} and upload the booking documents to proceed.` });
      return { purchase, fees: purchaseFeeBreakdown(price, settingsOf(tx.s)) };
    },
    { targetId: userId },
  );
}

export interface InstallmentPaymentInput {
  method: PaymentMethod;
  reference?: string;
  slipDataUrl?: string;
}

/** Buyer submits an instalment (or booking money) payment; finance verifies it. */
export function submitInstallmentPayment(userId: ID, purchaseId: ID, installmentIndex: number, input: InstallmentPaymentInput): Result<Payment> {
  return runTx(
    'purchase.installment.submit',
    (tx: Tx) => {
      requireUser(tx, userId);
      const pp = tx.s.purchases[purchaseId];
      if (!pp || pp.userId !== userId) tx.fail('NOT_FOUND', 'Purchase not found.');
      if (pp.status === 'cancelled') tx.fail('INVALID_STATE', 'This purchase is cancelled.');
      const inst = pp.installments[installmentIndex];
      if (installmentIndex !== -1 && !inst) tx.fail('NOT_FOUND', 'Instalment not found.');
      if (inst?.paidAt) tx.fail('ALREADY_PAID', 'This instalment is already paid.');
      if (!input.reference?.trim() && !input.slipDataUrl) tx.fail('PROOF_REQUIRED', 'Enter a reference or upload proof of payment.');
      const amount = installmentIndex === -1 ? 500_000 : inst.amount;
      if ((input.method === 'bkash' || input.method === 'nagad' || input.method === 'rocket' || input.method === 'upay') && amount > 500_000) tx.fail('LIMIT', 'Use RTGS, pay order or bank transfer for instalments.');
      const payment: Payment = { id: tx.id('pay'), orderId: purchaseId, userId, method: input.method, amount, reference: input.reference?.trim(), slipDataUrl: input.slipDataUrl, status: 'awaiting_verification', submittedAt: tx.now, note: installmentIndex === -1 ? 'Booking money' : `Instalment ${installmentIndex + 1} of ${pp.installments.length}` };
      tx.put('payments', payment);
      if (inst) {
        const installments = pp.installments.map((x, i) => (i === installmentIndex ? { ...x, paymentId: payment.id } : x));
        tx.patch('purchases', purchaseId, { installments });
      }
      notify(tx, userId, 'payment_received', { amount: money(amount), method: input.method, orderId: purchaseId });
      return payment;
    },
    { targetId: purchaseId },
  );
}

/** Finance verifies an instalment payment; marks the instalment paid and updates paidToDate. */
export function verifyInstallmentPayment(actorId: ID, paymentId: ID, note?: string): Result<PermanentPurchase> {
  return runTx(
    'purchase.installment.verify',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const p = tx.s.payments[paymentId];
      if (!p) tx.fail('NOT_FOUND', 'Payment not found.');
      const pp = tx.s.purchases[p.orderId];
      if (!pp) tx.fail('NOT_FOUND', 'This payment is not for a permanent purchase.');
      if (p.status !== 'awaiting_verification') tx.fail('INVALID_STATE', `Payment is already ${p.status}.`);
      tx.patch('payments', paymentId, { status: 'verified', verifiedAt: tx.now, verifiedBy: actorId, note: note ?? p.note });
      const installments = pp.installments.map((x) => (x.paymentId === paymentId ? { ...x, paidAt: tx.now } : x));
      const steps = pp.steps.map((s) => (s.order === 6 && s.status === 'not_started' ? { ...s, status: 'in_progress' as const } : s));
      const next = tx.patch('purchases', pp.id, { installments, paidToDate: pp.paidToDate + p.amount, steps, status: pp.status === 'booked' ? 'in_progress' : pp.status });
      audit.log(tx, { actorId, action: 'purchase.installment.verify', targetType: 'purchase', targetId: pp.id, after: { amount: p.amount, method: p.method }, note });
      notify(tx, pp.userId, 'payment_verified', { amount: money(p.amount), orderId: pp.id });
      return next;
    },
    { actorId, targetId: paymentId },
  );
}

/** Admin records an instalment as paid directly (e.g. RTGS seen on the bank statement). */
export function recordInstallmentPaid(actorId: ID, purchaseId: ID, installmentIndex: number, method: PaymentMethod, reference: string): Result<PermanentPurchase> {
  return runTx(
    'purchase.installment.record',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const pp = tx.s.purchases[purchaseId];
      if (!pp) tx.fail('NOT_FOUND', 'Purchase not found.');
      const inst = pp.installments[installmentIndex];
      if (!inst) tx.fail('NOT_FOUND', 'Instalment not found.');
      if (inst.paidAt) tx.fail('ALREADY_PAID', 'Already paid.');
      const payment: Payment = { id: tx.id('pay'), orderId: purchaseId, userId: pp.userId, method, amount: inst.amount, reference, status: 'verified', submittedAt: tx.now, verifiedAt: tx.now, verifiedBy: actorId, note: `Instalment ${installmentIndex + 1} recorded by staff` };
      tx.put('payments', payment);
      const installments = pp.installments.map((x, i) => (i === installmentIndex ? { ...x, paidAt: tx.now, paymentId: payment.id } : x));
      const next = tx.patch('purchases', purchaseId, { installments, paidToDate: pp.paidToDate + inst.amount, status: pp.status === 'booked' ? 'in_progress' : pp.status });
      audit.log(tx, { actorId, action: 'purchase.installment.record', targetType: 'purchase', targetId: purchaseId, after: { installment: installmentIndex + 1, amount: inst.amount, method, reference } });
      notify(tx, pp.userId, 'payment_verified', { amount: money(inst.amount), orderId: purchaseId });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}

function ensureOwnedUnit(tx: Tx, pp: PermanentPurchase, handoverStatus: OwnedUnit['handoverStatus']): OwnedUnit {
  const existing = Object.values(tx.s.ownedUnits).find((u) => u.purchaseId === pp.id);
  if (existing) return tx.patch('ownedUnits', existing.id, { handoverStatus });
  const unit: OwnedUnit = { id: tx.id('unit'), userId: pp.userId, propertyId: pp.propertyId, unitLabel: pp.unitLabel, purchaseId: pp.id, handoverStatus, serviceCharges: [], maintenanceRequests: [] };
  tx.put('ownedUnits', unit);
  const u = tx.s.users[pp.userId];
  if (u && u.role === 'investor') tx.patch('users', pp.userId, { role: 'owner' });
  return unit;
}

export function setPurchaseStatus(actorId: ID, purchaseId: ID, status: PermanentPurchase['status'], note?: string): Result<PermanentPurchase> {
  return runTx(
    'purchase.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      const pp = tx.s.purchases[purchaseId];
      if (!pp) tx.fail('NOT_FOUND', 'Purchase not found.');
      if (status === 'cancelled' && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason for cancellation.');
      const next = tx.patch('purchases', purchaseId, { status, handoverAt: status === 'handed_over' ? (pp.handoverAt ?? tx.now) : pp.handoverAt });
      syncUnitForPurchase(tx, next);
      if (status === 'registered') ensureOwnedUnit(tx, pp, 'scheduled');
      if (status === 'handed_over') ensureOwnedUnit(tx, pp, 'done');
      audit.log(tx, { actorId, action: 'purchase.status', targetType: 'purchase', targetId: purchaseId, before: { status: pp.status }, after: { status }, note });
      notify(tx, pp.userId, 'broadcast', { title: `Purchase update: ${pp.unitLabel}`, body: status === 'handed_over' ? 'Congratulations, your unit is handed over. Owner tools are now available in the portal.' : status === 'registered' ? 'Your sale deed is registered. Handover will be scheduled.' : `Status is now ${status.replace('_', ' ')}.${note ? ` ${note}` : ''}` });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}
