// Affiliate engine: referral creation (see auth.register), qualification on the
// invitee's first verified payment, payout requests and batches, fraud flags.

import { money } from '../format.ts';
import { affiliateBonus, currentAffiliateRules } from '../rules.ts';
import { selectReferralTree } from '../selectors.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Order, PayoutRequest, Referral } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

/** Inside a payment-verification transaction: qualify the invitee's pending referral. */
export function qualifyReferralOnPayment(tx: Tx, inviteeId: ID, order: Order, actorId?: ID): Referral | undefined {
  const rules = currentAffiliateRules(tx.s);
  const ref = Object.values(tx.s.referrals).find((r) => r.inviteeId === inviteeId && r.status === 'pending');
  if (!ref) return undefined;
  const invitee = tx.s.users[inviteeId];
  const inviter = tx.s.users[ref.inviterId];
  if (!invitee || !inviter) return undefined;
  if (ref.fraudFlags.length) {
    const flagged = tx.patch('referrals', ref.id, { status: 'flagged', firstPurchaseOrderId: order.id });
    if (actorId) audit.log(tx, { actorId, action: 'affiliate.autoflag', targetType: 'referral', targetId: ref.id, note: ref.fraudFlags.join(', ') });
    return flagged;
  }
  if (rules.requiresKycApproved && (invitee.kyc.status !== 'approved' || inviter.kyc.status !== 'approved')) {
    // stays pending until both are approved; remember the purchase
    return tx.patch('referrals', ref.id, { firstPurchaseOrderId: order.id, inviteeKycApproved: invitee.kyc.status === 'approved' });
  }
  const qualifiedCount = Object.values(tx.s.referrals).filter((r) => r.inviterId === ref.inviterId && (r.status === 'qualified' || r.status === 'paid')).length;
  const bonus = affiliateBonus(order.subtotal, qualifiedCount, rules);
  const next = tx.patch('referrals', ref.id, { status: 'qualified', inviteeKycApproved: true, firstPurchaseOrderId: order.id, bonusInviter: bonus.inviter, bonusInvitee: bonus.invitee });
  notify(tx, ref.inviterId, 'referral_qualified', { invitee: invitee.name, amount: money(bonus.inviter) });
  notify(tx, inviteeId, 'referral_qualified', { invitee: 'Your first purchase', amount: money(bonus.invitee) }, { channels: ['in_app'] });
  if (actorId) audit.log(tx, { actorId, action: 'affiliate.qualify', targetType: 'referral', targetId: ref.id, after: { bonusInviter: bonus.inviter, bonusInvitee: bonus.invitee, tier: bonus.tier } });
  return next;
}

/** Re-run qualification for referrals whose invitee has since been KYC-approved (admin housekeeping). */
export function requalifyPending(actorId: ID): Result<number> {
  return runTx(
    'affiliate.requalify',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'affiliate.manage');
      let n = 0;
      for (const r of Object.values(tx.s.referrals)) {
        if (r.status !== 'pending' || !r.firstPurchaseOrderId) continue;
        const order = tx.s.orders[r.firstPurchaseOrderId];
        if (!order) continue;
        const before = tx.s.referrals[r.id].status;
        qualifyReferralOnPayment(tx, r.inviteeId, order, actorId);
        if (tx.s.referrals[r.id].status !== before) n++;
      }
      return n;
    },
    { actorId },
  );
}

// ---------- payouts ----------

export function requestPayout(userId: ID, amount?: number): Result<PayoutRequest> {
  return runTx(
    'payout.request',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'KYC approval is required before requesting a payout.');
      if (!u.kyc.payout?.accountNumber) tx.fail('PAYOUT_ACCOUNT', 'Add a payout account in Settings first.');
      const tree = selectReferralTree(tx.s, userId);
      const amt = Math.round(amount ?? tree.available);
      if (amt <= 0) tx.fail('NOTHING_TO_PAY', 'No bonus available for payout.');
      if (amt > tree.available) tx.fail('INSUFFICIENT', `Available balance is ${money(tree.available)}.`);
      if (amt < 500) tx.fail('MIN_PAYOUT', 'Minimum payout is ৳500.');
      const req: PayoutRequest = { id: tx.id('po'), userId, amount: amt, requestedAt: tx.now, status: 'requested' };
      tx.put('payouts', req);
      return req;
    },
    { targetId: userId },
  );
}

export function createPayoutBatch(actorId: ID, payoutIds: ID[]): Result<{ batchId: ID; count: number; total: number }> {
  return runTx(
    'payout.batch',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payouts.manage');
      const batchId = `batch-${tx.now.slice(0, 10).replace(/-/g, '')}-${tx.id('b').slice(-4)}`;
      let total = 0;
      let count = 0;
      for (const id of payoutIds) {
        const p = tx.s.payouts[id];
        if (!p || p.status !== 'requested') continue;
        tx.patch('payouts', id, { status: 'batched', batchId });
        total += p.amount;
        count++;
      }
      if (!count) tx.fail('EMPTY', 'No requested payouts selected.');
      audit.log(tx, { actorId, action: 'payout.batch', targetType: 'payout_batch', targetId: batchId, after: { count, total } });
      return { batchId, count, total };
    },
    { actorId },
  );
}

export function markBatchPaid(actorId: ID, batchId: ID, note?: string): Result<number> {
  return runTx(
    'payout.paid',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payouts.manage');
      let n = 0;
      for (const p of Object.values(tx.s.payouts)) {
        if (p.batchId !== batchId || p.status !== 'batched') continue;
        tx.patch('payouts', p.id, { status: 'paid' });
        for (const r of Object.values(tx.s.referrals)) if (r.inviterId === p.userId && r.status === 'qualified') tx.patch('referrals', r.id, { status: 'paid' });
        notify(tx, p.userId, 'payout_paid', { amount: money(p.amount) });
        n++;
      }
      if (!n) tx.fail('EMPTY', 'No batched payouts in this batch.');
      audit.log(tx, { actorId, action: 'payout.paid', targetType: 'payout_batch', targetId: batchId, after: { count: n }, note });
      return n;
    },
    { actorId, targetId: batchId },
  );
}

export function rejectPayout(actorId: ID, payoutId: ID, note: string): Result<PayoutRequest> {
  return runTx(
    'payout.reject',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'payouts.manage');
      const p = tx.s.payouts[payoutId];
      if (!p) tx.fail('NOT_FOUND', 'Payout not found.');
      if (p.status === 'paid') tx.fail('INVALID_STATE', 'Already paid.');
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required.');
      const next = tx.patch('payouts', payoutId, { status: 'rejected' });
      audit.log(tx, { actorId, action: 'payout.reject', targetType: 'payout', targetId: payoutId, note });
      notify(tx, p.userId, 'broadcast', { title: 'Payout request declined', body: note }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: payoutId },
  );
}

// ---------- fraud ----------

export type FraudFlag = Referral['fraudFlags'][number];

export function flagReferral(actorId: ID, referralId: ID, flag: FraudFlag, reason: string): Result<Referral> {
  return runTx(
    'affiliate.flag',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'affiliate.flag');
      const r = tx.s.referrals[referralId];
      if (!r) tx.fail('NOT_FOUND', 'Referral not found.');
      if (!reason?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason for flagging.');
      const flags = Array.from(new Set([...r.fraudFlags, flag]));
      const next = tx.patch('referrals', referralId, { status: 'flagged', fraudFlags: flags });
      audit.log(tx, { actorId, action: 'affiliate.flag', targetType: 'referral', targetId: referralId, before: { status: r.status }, after: { flags }, note: reason });
      return next;
    },
    { actorId, targetId: referralId },
  );
}

/** Clear flags; status returns to pending (re-qualifies on the next housekeeping run) or qualified if it already had a purchase. */
export function clearReferralFlags(actorId: ID, referralId: ID, note: string): Result<Referral> {
  return runTx(
    'affiliate.unflag',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'affiliate.flag');
      const r = tx.s.referrals[referralId];
      if (!r) tx.fail('NOT_FOUND', 'Referral not found.');
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required.');
      tx.patch('referrals', referralId, { fraudFlags: [], status: 'pending' });
      const order = r.firstPurchaseOrderId ? tx.s.orders[r.firstPurchaseOrderId] : undefined;
      if (order) qualifyReferralOnPayment(tx, r.inviteeId, order, actorId);
      audit.log(tx, { actorId, action: 'affiliate.unflag', targetType: 'referral', targetId: referralId, note });
      return tx.s.referrals[referralId];
    },
    { actorId, targetId: referralId },
  );
}

/**
 * Claw back a qualified or paid referral: the inviter bonus is reversed in the
 * ledger (status 'clawed_back' removes it from `earned`; `clawbackAmount` records
 * what was taken back, which lowers `available` when the bonus was already paid out).
 */
export function clawbackReferral(actorId: ID, referralId: ID, reason: string): Result<Referral> {
  return runTx(
    'affiliate.clawback',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'affiliate.manage');
      const r = tx.s.referrals[referralId];
      if (!r) tx.fail('NOT_FOUND', 'Referral not found.');
      if (!reason?.trim()) tx.fail('NOTE_REQUIRED', 'Give the reason for the clawback.');
      if (r.status === 'clawed_back') tx.fail('INVALID_STATE', 'This referral was already clawed back.');
      if (r.status !== 'qualified' && r.status !== 'paid' && r.status !== 'flagged') tx.fail('INVALID_STATE', 'Only qualified, paid or flagged referrals can be clawed back.');
      const amount = r.bonusInviter ?? 0;
      const next = tx.patch('referrals', referralId, { status: 'clawed_back', clawedBackAt: tx.now, clawbackReason: reason.trim(), clawbackAmount: amount });
      audit.log(tx, { actorId, action: 'affiliate.clawback', targetType: 'referral', targetId: referralId, before: { status: r.status, bonusInviter: r.bonusInviter }, after: { status: 'clawed_back', reversed: amount }, note: reason.trim() });
      if (amount > 0) notify(tx, r.inviterId, 'broadcast', { title: 'Referral bonus reversed', body: `${money(amount)} was reversed from your affiliate ledger. Reason: ${reason.trim()}` }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: referralId },
  );
}

/** Scan for likely fraud (shared NID, shared phone, velocity) and flag; returns count flagged. */
export function runFraudScan(actorId: ID): Result<number> {
  return runTx(
    'affiliate.scan',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'affiliate.flag');
      let n = 0;
      const byInviter = new Map<ID, Referral[]>();
      for (const r of Object.values(tx.s.referrals)) {
        if (!byInviter.has(r.inviterId)) byInviter.set(r.inviterId, []);
        byInviter.get(r.inviterId)!.push(r);
      }
      for (const [inviterId, refs] of byInviter) {
        const inviter = tx.s.users[inviterId];
        if (!inviter) continue;
        // velocity: more than 5 referrals in 24h
        const sorted = refs.map((r) => new Date(r.createdAt).getTime()).sort((a, b) => a - b);
        let velocity = false;
        for (let i = 5; i < sorted.length; i++) if (sorted[i] - sorted[i - 5] < 86_400_000) velocity = true;
        for (const r of refs) {
          if (r.status === 'flagged' || r.status === 'clawed_back') continue;
          const invitee = tx.s.users[r.inviteeId];
          if (!invitee) continue;
          const flags: FraudFlag[] = [];
          if (invitee.kyc.idNumber && invitee.kyc.idNumber === inviter.kyc.idNumber) flags.push('shared_nid');
          if (invitee.phone === inviter.phone || invitee.email.toLowerCase() === inviter.email.toLowerCase()) flags.push('self_referral');
          if (velocity) flags.push('velocity');
          if (flags.length) {
            tx.patch('referrals', r.id, { status: 'flagged', fraudFlags: flags });
            audit.log(tx, { actorId, action: 'affiliate.flag', targetType: 'referral', targetId: r.id, after: { flags }, note: 'Automatic fraud scan.' });
            n++;
          }
        }
      }
      return n;
    },
    { actorId },
  );
}
