// Paperwork tracker for permanent purchases: step status, uploads, assignment,
// notes, fees and due dates. Buyers can upload and add notes; staff manage the rest.

import { currentUser, runTx, type Result, type Tx } from '../store.ts';
import { syncUnitForPurchase } from '../units.ts';
import type { ID, KycDocument, Money, PaperworkStep, PermanentPurchase, StepStatus } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

function getStep(tx: Tx, purchaseId: ID, stepId: ID): { purchase: PermanentPurchase; step: PaperworkStep; index: number } {
  const purchase = tx.s.purchases[purchaseId];
  if (!purchase) tx.fail('NOT_FOUND', 'Purchase not found.');
  const index = purchase.steps.findIndex((s) => s.id === stepId);
  if (index < 0) tx.fail('NOT_FOUND', 'Step not found.');
  return { purchase, step: purchase.steps[index], index };
}

function writeStep(tx: Tx, purchase: PermanentPurchase, index: number, step: PaperworkStep): PermanentPurchase {
  const steps = purchase.steps.map((s, i) => (i === index ? step : s));
  const done = steps.filter((s) => s.status === 'done').length;
  let status = purchase.status;
  if (status !== 'cancelled' && status !== 'handed_over') {
    if (done === steps.length) status = 'handed_over';
    else if (done >= 8) status = 'registered';
    else if (done >= 1) status = 'in_progress';
  }
  const next = tx.patch('purchases', purchase.id, { steps, status, handoverAt: status === 'handed_over' ? (purchase.handoverAt ?? tx.now) : purchase.handoverAt });
  if (status !== purchase.status) syncUnitForPurchase(tx, next);
  return next;
}

function requireBuyerOrStaff(tx: Tx, byId: ID, purchase: PermanentPurchase): 'buyer' | 'staff' {
  if (purchase.userId === byId) return 'buyer';
  requireStaff(tx, byId, 'paperwork.manage');
  return 'staff';
}

export function updateStepStatus(actorId: ID, purchaseId: ID, stepId: ID, status: StepStatus, note?: string): Result<PermanentPurchase> {
  return runTx(
    'paperwork.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      if (status === 'done' && index > 0 && purchase.steps[index - 1].status !== 'done' && !note?.trim()) tx.fail('OUT_OF_ORDER', 'Earlier steps are not done; add a note to complete this one out of order.');
      if (status === 'blocked' && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Say why the step is blocked.');
      const next: PaperworkStep = {
        ...step,
        status,
        completedAt: status === 'done' ? (step.completedAt ?? tx.now) : undefined,
        notes: note?.trim() ? [...step.notes, { by: actorId, at: tx.now, text: note.trim() }] : step.notes,
      };
      const updated = writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId, action: 'paperwork.status', targetType: 'purchase', targetId: purchaseId, before: { step: step.title, status: step.status }, after: { status }, note });
      if (status === 'awaiting_buyer') notify(tx, purchase.userId, 'broadcast', { title: `Action needed: ${step.title}`, body: `Please upload: ${step.requiredDocuments.join(', ')}.` }, { channels: ['in_app', 'email', 'sms'] });
      else if (status === 'done') notify(tx, purchase.userId, 'broadcast', { title: `Step completed: ${step.title}`, body: `${purchase.unitLabel}: ${step.title} is complete.` }, { channels: ['in_app', 'email'] });
      return updated;
    },
    { actorId, targetId: purchaseId },
  );
}

export function uploadStepDocument(byId: ID, purchaseId: ID, stepId: ID, doc: { fileName: string; dataUrl?: string; label?: string }): Result<KycDocument> {
  return runTx(
    'paperwork.upload',
    (tx: Tx) => {
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      const who = requireBuyerOrStaff(tx, byId, purchase);
      if (doc.dataUrl && doc.dataUrl.length > 600_000) tx.fail('TOO_LARGE', 'Please upload a file under 450 KB.');
      const upload: KycDocument = { id: tx.id('kd'), kind: 'other', fileName: doc.fileName, dataUrl: doc.dataUrl, uploadedAt: tx.now, status: who === 'staff' ? 'accepted' : 'pending', note: doc.label };
      const next: PaperworkStep = {
        ...step,
        uploads: [...step.uploads, upload],
        status: who === 'buyer' && step.status === 'awaiting_buyer' ? 'awaiting_admin' : step.status,
      };
      writeStep(tx, purchase, index, next);
      if (who === 'staff') audit.log(tx, { actorId: byId, action: 'paperwork.upload', targetType: 'purchase', targetId: purchaseId, after: { step: step.title, fileName: doc.fileName } });
      return upload;
    },
    { targetId: purchaseId },
  );
}

export interface SignDocumentInput {
  purchaseId: ID;
  stepId: ID;
  /** The signer's legal name as typed; must match the account name. */
  typedName: string;
  /** The document being signed (UserDocument.id from selectDocuments); omitted = the whole step. */
  documentId?: string;
  /** Human title for the signature record (defaults to the step title). */
  title?: string;
  /** Signer; defaults to the signed-in portal user. */
  userId?: ID;
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

/**
 * Buyer e-signs a step document with a typed signature. Writes a KycDocument-shaped
 * record (kind 'other', note 'e-signature') into the step uploads, adds a step
 * note and an audit entry. A step awaiting the buyer moves to awaiting_admin.
 */
export function signDocument(input: SignDocumentInput): Result<KycDocument> {
  const userId = input.userId ?? currentUser()?.id;
  return runTx(
    'paperwork.sign',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      const { purchase, step, index } = getStep(tx, input.purchaseId, input.stepId);
      if (purchase.userId !== u.id) tx.fail('FORBIDDEN', 'Only the buyer can sign this document.');
      if (purchase.status === 'cancelled') tx.fail('INVALID_STATE', 'This purchase is cancelled.');
      const typed = input.typedName?.trim() ?? '';
      if (typed.toLowerCase() !== u.name.trim().toLowerCase()) tx.fail('NAME_MISMATCH', `Type your name exactly as on your account: ${u.name}.`);
      if (step.uploads.some((d) => d.note === 'e-signature' && (input.documentId ? d.documentId === input.documentId : !d.documentId))) tx.fail('ALREADY_SIGNED', 'This document is already signed.');
      const title = input.title?.trim() || step.title;
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>E-signature</title></head><body style="font-family:sans-serif;color:#173A43;margin:32px"><h1 style="font-size:18px">Electronic signature record</h1><p>Document: ${title}</p><p>Purchase: ${purchase.unitLabel} (${purchase.id})</p><p>Step: ${step.title}</p><p>Signed by: <strong>${u.name}</strong> (account ${u.id})</p><p>Typed signature: <em style="font-size:22px">${typed}</em></p><p>Signed at: ${tx.now}</p><p style="font-size:12px;color:#6b7c80">Typed signatures are accepted under the Information and Communication Technology Act 2006 (Bangladesh) for this purpose.</p></body></html>`;
      const record: KycDocument = {
        id: tx.id('kd'),
        kind: 'other',
        fileName: `e-signature-${slug(title)}.html`,
        dataUrl: `data:text/html;base64,${toBase64(html)}`,
        uploadedAt: tx.now,
        status: 'accepted',
        note: 'e-signature',
        signedBy: u.id,
        signedName: typed,
        documentId: input.documentId,
      };
      const next: PaperworkStep = {
        ...step,
        uploads: [...step.uploads, record],
        notes: [...step.notes, { by: u.id, at: tx.now, text: `E-signed "${title}" by ${typed} (typed signature).` }],
        status: step.status === 'awaiting_buyer' ? 'awaiting_admin' : step.status,
      };
      writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId: u.id, action: 'paperwork.sign', targetType: 'purchase', targetId: purchase.id, after: { step: step.title, documentId: input.documentId, title, signedName: typed } });
      return record;
    },
    { actorId: userId, targetId: input.purchaseId },
  );
}

function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  // btoa exists in browsers and Node 16+; fall back to a manual encoder elsewhere
  if (typeof btoa === 'function') return btoa(bin);
  const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bin.length; i += 3) {
    const a = bin.charCodeAt(i);
    const b = i + 1 < bin.length ? bin.charCodeAt(i + 1) : NaN;
    const c = i + 2 < bin.length ? bin.charCodeAt(i + 2) : NaN;
    out += T[a >> 2] + T[((a & 3) << 4) | (Number.isNaN(b) ? 0 : b >> 4)] + (Number.isNaN(b) ? '=' : T[((b & 15) << 2) | (Number.isNaN(c) ? 0 : c >> 6)]) + (Number.isNaN(c) ? '=' : T[c & 63]);
  }
  return out;
}

export function reviewStepDocument(actorId: ID, purchaseId: ID, stepId: ID, uploadId: ID, status: 'accepted' | 'rejected', note?: string): Result<PaperworkStep> {
  return runTx(
    'paperwork.review_upload',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      if (status === 'rejected' && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Say what is wrong with the document.');
      const uploads = step.uploads.map((u) => (u.id === uploadId ? { ...u, status, note } : u));
      const next: PaperworkStep = { ...step, uploads, status: status === 'rejected' ? 'awaiting_buyer' : step.status };
      writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId, action: 'paperwork.review_upload', targetType: 'purchase', targetId: purchaseId, after: { step: step.title, uploadId, status }, note });
      if (status === 'rejected') notify(tx, purchase.userId, 'broadcast', { title: `Document needs attention: ${step.title}`, body: note ?? '' }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}

export function assignStep(actorId: ID, purchaseId: ID, stepId: ID, assigneeId: ID | undefined): Result<PaperworkStep> {
  return runTx(
    'paperwork.assign',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      if (assigneeId && !tx.s.staff[assigneeId]) tx.fail('NOT_FOUND', 'Assignee must be a staff member.');
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      const next: PaperworkStep = { ...step, assigneeId };
      writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId, action: 'paperwork.assign', targetType: 'purchase', targetId: purchaseId, before: { assigneeId: step.assigneeId }, after: { assigneeId, step: step.title } });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}

export function addStepNote(byId: ID, purchaseId: ID, stepId: ID, text: string): Result<PaperworkStep> {
  return runTx(
    'paperwork.note',
    (tx: Tx) => {
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      requireBuyerOrStaff(tx, byId, purchase);
      if (!text?.trim()) tx.fail('INVALID', 'Enter a note.');
      const next: PaperworkStep = { ...step, notes: [...step.notes, { by: byId, at: tx.now, text: text.trim() }] };
      writeStep(tx, purchase, index, next);
      return next;
    },
    { targetId: purchaseId },
  );
}

export function setStepFee(actorId: ID, purchaseId: ID, stepId: ID, fee: Money | undefined, feeNote?: string): Result<PaperworkStep> {
  return runTx(
    'paperwork.fee',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      if (fee !== undefined && fee < 0) tx.fail('INVALID', 'Fee cannot be negative.');
      const next: PaperworkStep = { ...step, fee, feeNote: feeNote ?? step.feeNote };
      writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId, action: 'paperwork.fee', targetType: 'purchase', targetId: purchaseId, before: { fee: step.fee }, after: { fee, step: step.title }, note: feeNote });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}

export function setStepDue(actorId: ID, purchaseId: ID, stepId: ID, dueAt: string | undefined): Result<PaperworkStep> {
  return runTx(
    'paperwork.due',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'paperwork.manage');
      const { purchase, step, index } = getStep(tx, purchaseId, stepId);
      const next: PaperworkStep = { ...step, dueAt };
      writeStep(tx, purchase, index, next);
      audit.log(tx, { actorId, action: 'paperwork.due', targetType: 'purchase', targetId: purchaseId, before: { dueAt: step.dueAt }, after: { dueAt, step: step.title } });
      return next;
    },
    { actorId, targetId: purchaseId },
  );
}
