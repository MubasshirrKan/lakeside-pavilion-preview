// KYC wizard (save-and-resume, submit) and admin review; registration approval.

import { events } from '../../lib/events.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, KycDocument, KycLevel, KycProfile, User } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

export type KycPatch = Partial<Omit<KycProfile, 'status' | 'documents' | 'level' | 'reviewedAt' | 'reviewerId' | 'submittedAt'>>;

const EDITABLE: KycProfile['status'][] = ['draft', 'needs_changes'];

/** Save one wizard step. Allowed while draft or needs_changes. */
export function saveKycStep(userId: ID, patch: KycPatch): Result<KycProfile> {
  return runTx(
    'kyc.save',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!EDITABLE.includes(u.kyc.status)) tx.fail('LOCKED', 'Your KYC is under review and cannot be edited now.');
      const kyc: KycProfile = { ...u.kyc, ...patch };
      // keep `nominee` (primary) and `nominees` (all) in step whichever the caller sent
      if (patch.nominees) kyc.nominee = patch.nominees[0] ?? kyc.nominee;
      else if (patch.nominee) kyc.nominees = [patch.nominee, ...(kyc.nominees ?? []).slice(1)];
      if (kyc.nominees) {
        const total = kyc.nominees.reduce((a, n) => a + (Number(n.sharePct) || 0), 0);
        if (kyc.nominees.length > 0 && total !== 100) tx.fail('NOMINEE_SHARE', 'Nominee shares must total 100%.');
      }
      if (patch.riskAnswers && !patch.riskAnswers.every((n) => Number.isFinite(n))) tx.fail('INVALID', 'Risk answers must be numbers.');
      tx.patch('users', userId, { kyc });
      return kyc;
    },
    { targetId: userId },
  );
}

export function addKycDocument(userId: ID, doc: { kind: KycDocument['kind']; fileName: string; dataUrl?: string }): Result<KycDocument> {
  return runTx(
    'kyc.document.add',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!EDITABLE.includes(u.kyc.status)) tx.fail('LOCKED', 'Your KYC is under review and cannot be edited now.');
      if (doc.dataUrl && doc.dataUrl.length > 400_000) tx.fail('TOO_LARGE', 'Please upload an image under 300 KB.');
      const d: KycDocument = { id: tx.id('kd'), kind: doc.kind, fileName: doc.fileName, dataUrl: doc.dataUrl, uploadedAt: tx.now, status: 'pending' };
      const documents = [...u.kyc.documents.filter((x) => !(x.kind === doc.kind && x.kind !== 'other')), d];
      tx.patch('users', userId, { kyc: { ...u.kyc, documents } });
      return d;
    },
    { targetId: userId },
  );
}

export function removeKycDocument(userId: ID, docId: ID): Result<void> {
  return runTx(
    'kyc.document.remove',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!EDITABLE.includes(u.kyc.status)) tx.fail('LOCKED', 'Your KYC is under review and cannot be edited now.');
      tx.patch('users', userId, { kyc: { ...u.kyc, documents: u.kyc.documents.filter((d) => d.id !== docId) } });
    },
    { targetId: userId },
  );
}

export interface KycValidation {
  ok: boolean;
  missing: string[];
}

/** Required fields for a submission (level 1: id + selfie; level 2 adds address, nominee, payout, source of funds). */
export function validateKyc(kyc: KycProfile, targetLevel: KycLevel = 2): KycValidation {
  const missing: string[] = [];
  const has = (k: KycDocument['kind']) => kyc.documents.some((d) => d.kind === k && d.status !== 'rejected');
  if (!kyc.idNumber) missing.push('ID number');
  if (!kyc.dateOfBirth) missing.push('Date of birth');
  if (kyc.idType === 'nid') {
    if (!has('nid_front')) missing.push('NID front');
    if (!has('nid_back')) missing.push('NID back');
  } else if (!has('passport')) missing.push('Passport');
  if (!has('selfie')) missing.push('Selfie');
  if (!kyc.termsSignedAt) missing.push('Signed terms');
  if (targetLevel >= 2) {
    if (!kyc.address?.line1 || !kyc.address.district) missing.push('Address');
    if (!kyc.occupation) missing.push('Occupation');
    if (!kyc.incomeBand) missing.push('Income band');
    if (!kyc.sourceOfFunds) missing.push('Source of funds');
    const primary = kyc.nominees?.[0] ?? kyc.nominee;
    if (!primary?.name || !primary.nid) missing.push('Nominee');
    if (!kyc.payout?.accountNumber) missing.push('Payout account');
    if (kyc.riskScore === undefined) missing.push('Risk questionnaire');
  }
  return { ok: missing.length === 0, missing };
}

/** Submit for review. Level is 2 when all full fields are present, else 1. */
export function submitKyc(userId: ID): Result<KycProfile> {
  return runTx(
    'kyc.submit',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (!EDITABLE.includes(u.kyc.status)) tx.fail('ALREADY_SUBMITTED', 'Your KYC is already submitted.');
      const full = validateKyc(u.kyc, 2);
      const simplified = validateKyc(u.kyc, 1);
      if (!simplified.ok) tx.fail('INCOMPLETE', `Please complete: ${simplified.missing.join(', ')}.`);
      const kyc: KycProfile = {
        ...u.kyc,
        level: full.ok ? 2 : 1,
        status: 'submitted',
        submittedAt: tx.now,
        reviewNote: undefined,
        documents: u.kyc.documents.map((d) => (d.status === 'rejected' ? { ...d, status: 'pending' as const } : d)),
      };
      tx.patch('users', userId, { kyc });
      notify(tx, userId, 'kyc_submitted', { date: tx.now.slice(0, 10) });
      tx.defer(() => events.emit('live', { type: 'kyc_submitted', userId }));
      return kyc;
    },
    { targetId: userId },
  );
}

// ---------- admin review ----------

export function startKycReview(actorId: ID, userId: ID): Result<User> {
  return runTx(
    'kyc.review.start',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'kyc.review');
      const u = tx.s.users[userId];
      if (!u) tx.fail('NOT_FOUND', 'User not found.');
      if (u.kyc.status !== 'submitted') tx.fail('INVALID_STATE', `KYC is ${u.kyc.status}, not submitted.`);
      const next = tx.patch('users', userId, { kyc: { ...u.kyc, status: 'under_review', reviewerId: actorId } });
      audit.log(tx, { actorId, action: 'kyc.review.start', targetType: 'user', targetId: userId });
      return next;
    },
    { actorId, targetId: userId },
  );
}

export type KycDecision = 'approve' | 'needs_changes' | 'reject';

export interface ReviewKycInput {
  decision: KycDecision;
  note?: string;
  /** Override the level granted (default: as submitted). */
  level?: KycLevel;
  /** Per-document statuses set during review. */
  documentStatuses?: Record<ID, { status: KycDocument['status']; note?: string }>;
}

export function reviewKyc(actorId: ID, userId: ID, input: ReviewKycInput): Result<User> {
  return runTx(
    'kyc.review',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'kyc.review');
      const u = tx.s.users[userId];
      if (!u) tx.fail('NOT_FOUND', 'User not found.');
      if (u.kyc.status !== 'submitted' && u.kyc.status !== 'under_review') tx.fail('INVALID_STATE', `KYC is ${u.kyc.status}; only submitted or under review KYC can be decided.`);
      if (input.decision !== 'approve' && !input.note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required when requesting changes or rejecting.');
      const status = input.decision === 'approve' ? 'approved' : input.decision === 'needs_changes' ? 'needs_changes' : 'rejected';
      const documents = u.kyc.documents.map((d) => {
        const o = input.documentStatuses?.[d.id];
        if (o) return { ...d, status: o.status, note: o.note };
        return input.decision === 'approve' ? { ...d, status: 'accepted' as const } : d;
      });
      const kyc: KycProfile = {
        ...u.kyc,
        status,
        level: input.decision === 'approve' ? (input.level ?? (u.kyc.level || 1)) : u.kyc.level,
        reviewedAt: tx.now,
        reviewerId: actorId,
        reviewNote: input.note,
        documents,
      };
      const patch: Partial<User> = { kyc };
      // approving KYC also approves a pending registration
      if (input.decision === 'approve' && u.registrationStatus === 'pending') {
        patch.registrationStatus = 'approved';
        patch.approvedAt = tx.now;
      }
      if (input.decision === 'reject' && u.registrationStatus === 'pending') patch.registrationStatus = 'rejected';
      const next = tx.patch('users', userId, patch);

      // affiliate gating
      for (const r of Object.values(tx.s.referrals)) {
        if (r.inviteeId === userId && r.inviteeKycApproved !== (status === 'approved')) tx.patch('referrals', r.id, { inviteeKycApproved: status === 'approved' });
      }

      audit.log(tx, { actorId, action: `kyc.${input.decision}`, targetType: 'user', targetId: userId, before: { status: u.kyc.status }, after: { status, level: kyc.level }, note: input.note });
      if (status === 'approved') notify(tx, userId, 'kyc_approved', { level: String(kyc.level) });
      else if (status === 'needs_changes') notify(tx, userId, 'kyc_needs_changes', { note: input.note ?? '' });
      else notify(tx, userId, 'kyc_needs_changes', { note: `Your KYC was not approved: ${input.note ?? ''}` });
      return next;
    },
    { actorId, targetId: userId },
  );
}

// ---------- registration approvals ----------

export function reviewRegistration(actorId: ID, userId: ID, decision: 'approve' | 'reject' | 'suspend' | 'reinstate', note?: string): Result<User> {
  return runTx(
    'registration.review',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'registrations.review');
      const u = tx.s.users[userId];
      if (!u) tx.fail('NOT_FOUND', 'User not found.');
      if ((decision === 'reject' || decision === 'suspend') && !note?.trim()) tx.fail('NOTE_REQUIRED', 'A note is required.');
      const registrationStatus: User['registrationStatus'] = decision === 'approve' || decision === 'reinstate' ? 'approved' : decision === 'reject' ? 'rejected' : 'suspended';
      const next = tx.patch('users', userId, { registrationStatus, approvedAt: registrationStatus === 'approved' ? (u.approvedAt ?? tx.now) : u.approvedAt });
      audit.log(tx, { actorId, action: `registration.${decision}`, targetType: 'user', targetId: userId, before: { registrationStatus: u.registrationStatus }, after: { registrationStatus }, note });
      if (decision === 'approve') notify(tx, userId, 'registration_approved');
      return next;
    },
    { actorId, targetId: userId },
  );
}
