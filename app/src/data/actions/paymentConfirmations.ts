// Two-stage payment confirmation on the Share pricing page.
// Stage 1: Accounts & Finance enter the amount, transaction ID and receipt
// details and attach the bank statement. That is NOT a confirmation.
// Stage 2: a Super Admin (never the submitter) checks every item for an exact
// match and marks it Verified (payment confirmed) or Not Verified (returned to
// Accounts & Finance to raise with management and correct).

import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, ISODate, Money, PaymentAttachment, PaymentConfirmation, PaymentConfirmationChecks, PaymentConfirmationStatus, PlatformState } from '../types.ts';
import { audit, requireStaff } from './admin.ts';

export interface PaymentConfirmationInput {
  propertyId: ID;
  payerName: string;
  amount: Money;
  transactionId: string;
  bankName: string;
  receiptNo: string;
  receiptDate: ISODate;
  statement?: PaymentAttachment;
  receipt?: PaymentAttachment;
  note?: string;
}

const ALL_CHECKS: (keyof PaymentConfirmationChecks)[] = ['amount', 'statement', 'transactionId', 'receipt'];

function validate(tx: Tx, input: PaymentConfirmationInput) {
  if (!tx.s.properties[input.propertyId]) tx.fail('NOT_FOUND', 'Property not found.');
  if (!input.payerName.trim()) tx.fail('INVALID', 'Enter the payer name.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) tx.fail('INVALID', 'Enter the payment amount.');
  if (!input.transactionId.trim()) tx.fail('INVALID', 'Enter the transaction ID.');
  if (!input.bankName.trim()) tx.fail('INVALID', 'Enter the bank name.');
  if (!input.receiptNo.trim()) tx.fail('INVALID', 'Enter the receipt number.');
  if (!input.receiptDate) tx.fail('INVALID', 'Enter the receipt date.');
  if (!input.statement?.name) tx.fail('INVALID', 'Attach the bank statement.');
}

function requireFinance(tx: Tx, actorId: ID) {
  const staff = requireStaff(tx, actorId, 'payments.verify');
  if (staff.adminRole !== 'finance') tx.fail('FORBIDDEN', 'Only Accounts & Finance submit payment details for verification.');
  return staff;
}

function requireSuperAdmin(tx: Tx, actorId: ID) {
  const staff = requireStaff(tx, actorId);
  if (staff.adminRole !== 'super_admin') tx.fail('FORBIDDEN', 'Only a Super Admin can verify a payment.');
  return staff;
}

/** Stage 1: Accounts & Finance send payment details to the Super Admin. */
export function submit(actorId: ID, input: PaymentConfirmationInput): Result<PaymentConfirmation> {
  return runTx(
    'paymentConfirmation.submit',
    (tx: Tx) => {
      requireFinance(tx, actorId);
      validate(tx, input);
      const dup = Object.values(tx.s.paymentConfirmations ?? {}).find((c) => c.transactionId.trim().toLowerCase() === input.transactionId.trim().toLowerCase() && c.status !== 'not_verified');
      if (dup) tx.fail('DUPLICATE', `Transaction ID ${input.transactionId} has already been submitted.`);
      const item: PaymentConfirmation = {
        id: tx.id('pcf'),
        propertyId: input.propertyId,
        payerName: input.payerName.trim(),
        amount: Math.round(input.amount),
        transactionId: input.transactionId.trim(),
        bankName: input.bankName.trim(),
        receiptNo: input.receiptNo.trim(),
        receiptDate: input.receiptDate,
        statement: input.statement as PaymentAttachment,
        receipt: input.receipt,
        financeNote: input.note?.trim() || undefined,
        status: 'pending_super_admin',
        submittedBy: actorId,
        submittedAt: tx.now,
        history: [{ at: tx.now, actorId, action: 'submitted', note: input.note?.trim() || undefined }],
      };
      tx.put('paymentConfirmations', item);
      audit.log(tx, { actorId, action: 'paymentConfirmation.submit', targetType: 'payment_confirmation', targetId: item.id, after: { amount: item.amount, transactionId: item.transactionId, status: item.status }, note: item.financeNote });
      return item;
    },
    { actorId },
  );
}

/** After a Not Verified return, Accounts & Finance correct the details and send them back. */
export function resubmit(actorId: ID, id: ID, input: PaymentConfirmationInput): Result<PaymentConfirmation> {
  return runTx(
    'paymentConfirmation.resubmit',
    (tx: Tx) => {
      requireFinance(tx, actorId);
      const cur = tx.s.paymentConfirmations?.[id];
      if (!cur) tx.fail('NOT_FOUND', 'Payment submission not found.');
      if (cur.status !== 'not_verified') tx.fail('INVALID_STATE', 'Only a submission marked Not Verified can be resubmitted.');
      validate(tx, input);
      const note = input.note?.trim() ?? '';
      if (!note) tx.fail('NOTE_REQUIRED', 'Explain what was checked with management and corrected.');
      const next = tx.patch('paymentConfirmations', id, {
        payerName: input.payerName.trim(),
        amount: Math.round(input.amount),
        transactionId: input.transactionId.trim(),
        bankName: input.bankName.trim(),
        receiptNo: input.receiptNo.trim(),
        receiptDate: input.receiptDate,
        statement: input.statement as PaymentAttachment,
        receipt: input.receipt,
        financeNote: note,
        status: 'pending_super_admin',
        submittedBy: actorId,
        submittedAt: tx.now,
        reviewedBy: undefined,
        reviewedAt: undefined,
        checks: undefined,
        history: [...cur.history, { at: tx.now, actorId, action: 'resubmitted', note }],
      });
      audit.log(tx, { actorId, action: 'paymentConfirmation.resubmit', targetType: 'payment_confirmation', targetId: id, before: { amount: cur.amount, transactionId: cur.transactionId }, after: { amount: next.amount, transactionId: next.transactionId }, note });
      return next;
    },
    { actorId, targetId: id },
  );
}

/** Stage 2: Super Admin decision. Verified requires every item to match exactly. */
export function review(actorId: ID, id: ID, decision: 'verified' | 'not_verified', checks: PaymentConfirmationChecks, note?: string): Result<PaymentConfirmation> {
  return runTx(
    `paymentConfirmation.${decision}`,
    (tx: Tx) => {
      requireSuperAdmin(tx, actorId);
      const cur = tx.s.paymentConfirmations?.[id];
      if (!cur) tx.fail('NOT_FOUND', 'Payment submission not found.');
      if (cur.status !== 'pending_super_admin') tx.fail('INVALID_STATE', 'This submission is not awaiting Super Admin verification.');
      if (cur.submittedBy === actorId) tx.fail('MAKER_CHECKER', 'The person who submitted the payment cannot verify it.');
      if (decision === 'verified' && !ALL_CHECKS.every((k) => checks[k])) tx.fail('MISMATCH', 'Every item must match exactly before the payment can be verified.');
      if (decision === 'not_verified' && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Tell Accounts & Finance what did not match.');
      const next = tx.patch('paymentConfirmations', id, {
        status: decision,
        reviewedBy: actorId,
        reviewedAt: tx.now,
        reviewNote: note?.trim() || undefined,
        checks: { ...checks },
        history: [...cur.history, { at: tx.now, actorId, action: decision, note: note?.trim() || undefined }],
      });
      audit.log(tx, { actorId, action: `paymentConfirmation.${decision}`, targetType: 'payment_confirmation', targetId: id, before: { status: cur.status }, after: { status: decision, checks }, note: note?.trim() || undefined });
      return next;
    },
    { actorId, targetId: id },
  );
}

export function selectPaymentConfirmations(s: PlatformState, propertyId?: ID, status?: PaymentConfirmationStatus): PaymentConfirmation[] {
  return Object.values(s.paymentConfirmations ?? {})
    .filter((c) => (!propertyId || c.propertyId === propertyId) && (!status || c.status === status))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}
