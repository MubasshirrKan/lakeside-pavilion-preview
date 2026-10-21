// Owner portal: service charges, maintenance requests, handover scheduling.

import { money } from '../format.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Money, OwnedUnit, Payment, PaymentMethod } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

function getUnit(tx: Tx, unitId: ID): OwnedUnit {
  const u = tx.s.ownedUnits[unitId];
  if (!u) tx.fail('NOT_FOUND', 'Unit not found.');
  return u;
}

export function issueServiceCharge(actorId: ID, unitId: ID, input: { period: string; amount: Money; dueAt: string }): Result<OwnedUnit> {
  return runTx(
    'owner.charge.issue',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'owner.manage');
      const unit = getUnit(tx, unitId);
      if (unit.serviceCharges.some((c) => c.period === input.period)) tx.fail('DUPLICATE', `A charge for ${input.period} already exists.`);
      if (!(input.amount > 0)) tx.fail('INVALID', 'Amount must be positive.');
      const next = tx.patch('ownedUnits', unitId, { serviceCharges: [...unit.serviceCharges, { id: tx.id('sc'), period: input.period, amount: input.amount, dueAt: input.dueAt }] });
      audit.log(tx, { actorId, action: 'owner.charge.issue', targetType: 'unit', targetId: unitId, after: input });
      notify(tx, unit.userId, 'broadcast', { title: `Service charge invoice ${input.period}`, body: `${unit.unitLabel}: ${money(input.amount)} due ${input.dueAt.slice(0, 10)}.` });
      return next;
    },
    { actorId, targetId: unitId },
  );
}

/** Owner pays a service charge; the payment awaits verification like any other. */
export function payServiceCharge(userId: ID, unitId: ID, chargeId: ID, input: { method: PaymentMethod; reference?: string; slipDataUrl?: string }): Result<Payment> {
  return runTx(
    'owner.charge.pay',
    (tx: Tx) => {
      requireUser(tx, userId);
      const unit = getUnit(tx, unitId);
      if (unit.userId !== userId) tx.fail('FORBIDDEN', 'This unit is not yours.');
      const charge = unit.serviceCharges.find((c) => c.id === chargeId);
      if (!charge) tx.fail('NOT_FOUND', 'Charge not found.');
      if (charge.paidAt) tx.fail('ALREADY_PAID', 'This charge is already paid.');
      if (!input.reference?.trim() && !input.slipDataUrl) tx.fail('PROOF_REQUIRED', 'Enter a reference or upload proof of payment.');
      if (Object.values(tx.s.payments).some((p) => p.orderId === chargeId && p.status === 'awaiting_verification')) tx.fail('PENDING', 'A payment for this charge is already awaiting verification.');
      const payment: Payment = { id: tx.id('pay'), orderId: chargeId, userId, method: input.method, amount: charge.amount, reference: input.reference?.trim(), slipDataUrl: input.slipDataUrl, status: 'awaiting_verification', submittedAt: tx.now, note: `Service charge ${charge.period}, ${unit.unitLabel}` };
      tx.put('payments', payment);
      notify(tx, userId, 'payment_received', { amount: money(charge.amount), method: input.method, orderId: `service charge ${charge.period}` });
      return payment;
    },
    { targetId: unitId },
  );
}

export function verifyServiceChargePayment(actorId: ID, paymentId: ID, note?: string): Result<OwnedUnit> {
  return runTx(
    'owner.charge.verify',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payments.verify');
      const p = tx.s.payments[paymentId];
      if (!p) tx.fail('NOT_FOUND', 'Payment not found.');
      if (p.status !== 'awaiting_verification') tx.fail('INVALID_STATE', `Payment is already ${p.status}.`);
      const unit = Object.values(tx.s.ownedUnits).find((u) => u.serviceCharges.some((c) => c.id === p.orderId));
      if (!unit) tx.fail('NOT_FOUND', 'This payment is not for a service charge.');
      tx.patch('payments', paymentId, { status: 'verified', verifiedAt: tx.now, verifiedBy: actorId, note: note ?? p.note });
      const next = tx.patch('ownedUnits', unit.id, { serviceCharges: unit.serviceCharges.map((c) => (c.id === p.orderId ? { ...c, paidAt: tx.now } : c)) });
      audit.log(tx, { actorId, action: 'owner.charge.verify', targetType: 'unit', targetId: unit.id, after: { chargeId: p.orderId, amount: p.amount }, note });
      notify(tx, unit.userId, 'payment_verified', { amount: money(p.amount), orderId: 'service charge' });
      return next;
    },
    { actorId, targetId: paymentId },
  );
}

export function createMaintenanceRequest(userId: ID, unitId: ID, title: string): Result<OwnedUnit> {
  return runTx(
    'owner.maintenance.create',
    (tx: Tx) => {
      requireUser(tx, userId);
      const unit = getUnit(tx, unitId);
      if (unit.userId !== userId) tx.fail('FORBIDDEN', 'This unit is not yours.');
      if (!title?.trim() || title.trim().length < 5) tx.fail('INVALID', 'Describe the issue in a few words.');
      const next = tx.patch('ownedUnits', unitId, { maintenanceRequests: [{ id: tx.id('mr'), title: title.trim(), status: 'open', createdAt: tx.now }, ...unit.maintenanceRequests] });
      for (const staffId of Object.values(tx.s.staff).filter((s) => s.adminRole === 'property_manager').map((s) => s.id)) {
        notify(tx, staffId, 'broadcast', { title: `Maintenance request: ${unit.unitLabel}`, body: title.trim() }, { channels: ['in_app'] });
      }
      return next;
    },
    { targetId: unitId },
  );
}

export function updateMaintenanceStatus(actorId: ID, unitId: ID, requestId: ID, status: 'open' | 'in_progress' | 'closed', note?: string): Result<OwnedUnit> {
  return runTx(
    'owner.maintenance.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'owner.manage');
      const unit = getUnit(tx, unitId);
      const req = unit.maintenanceRequests.find((r) => r.id === requestId);
      if (!req) tx.fail('NOT_FOUND', 'Request not found.');
      const next = tx.patch('ownedUnits', unitId, { maintenanceRequests: unit.maintenanceRequests.map((r) => (r.id === requestId ? { ...r, status } : r)) });
      audit.log(tx, { actorId, action: 'owner.maintenance.status', targetType: 'unit', targetId: unitId, before: { status: req.status }, after: { status, title: req.title }, note });
      notify(tx, unit.userId, 'broadcast', { title: `Maintenance update: ${req.title}`, body: `Status: ${status.replace('_', ' ')}.${note ? ` ${note}` : ''}` }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: unitId },
  );
}

export function setHandoverStatus(actorId: ID, unitId: ID, handoverStatus: OwnedUnit['handoverStatus'], note?: string): Result<OwnedUnit> {
  return runTx(
    'owner.handover',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'owner.manage');
      const unit = getUnit(tx, unitId);
      const next = tx.patch('ownedUnits', unitId, { handoverStatus });
      audit.log(tx, { actorId, action: 'owner.handover', targetType: 'unit', targetId: unitId, before: { handoverStatus: unit.handoverStatus }, after: { handoverStatus }, note });
      notify(tx, unit.userId, 'broadcast', { title: `Handover ${handoverStatus === 'done' ? 'complete' : handoverStatus}`, body: `${unit.unitLabel}.${note ? ` ${note}` : ''}` });
      return next;
    },
    { actorId, targetId: unitId },
  );
}
