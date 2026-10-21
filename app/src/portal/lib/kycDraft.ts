// Wizard-local draft for fields that do not live on `KycProfile` yet, plus the
// resume pointer. Everything that *does* fit the contract is saved through
// `kyc.saveKycStep` so the admin sees the same data.
//
// TODO(data): `KycProfile.nominee` is a single Nominee; the wizard allows up
// to two (shares must total 100). The primary nominee is written to the
// profile; the secondary one and the raw risk answers are kept here.

import { useCallback, useSyncExternalStore } from 'react';
import type { ID, Nominee } from '@/data/types';

export type WizardStepId = 'account' | 'otp' | 'identity' | 'selfie' | 'address' | 'profile' | 'nominee' | 'payout' | 'risk' | 'terms' | 'submitted';

export const WIZARD_STEPS: WizardStepId[] = ['account', 'otp', 'identity', 'selfie', 'address', 'profile', 'nominee', 'payout', 'risk', 'terms', 'submitted'];

export interface KycDraft {
  step: WizardStepId;
  secondaryNominee?: Nominee;
  riskAnswers?: Record<string, number>;
  intlAddress?: { line1: string; city: string; region: string; postcode: string; country: string };
  signatureName?: string;
  livenessPassed?: boolean;
  updatedAt: string;
}

const KEY = (userId: ID) => `lp.portalA.kycDraft.${userId}`;
const PENDING_KEY = 'lp.portalA.register.pending';

const listeners = new Set<() => void>();
const cache = new Map<string, KycDraft | null>();

function read(userId: ID): KycDraft | null {
  if (cache.has(userId)) return cache.get(userId) ?? null;
  try {
    const raw = localStorage.getItem(KEY(userId));
    const parsed = raw ? (JSON.parse(raw) as KycDraft) : null;
    cache.set(userId, parsed);
    return parsed;
  } catch {
    cache.set(userId, null);
    return null;
  }
}

export function getDraft(userId: ID): KycDraft | null {
  return read(userId);
}

export function saveDraft(userId: ID, patch: Partial<KycDraft>): KycDraft {
  const prev = read(userId) ?? { step: 'identity' as WizardStepId, updatedAt: new Date().toISOString() };
  const next: KycDraft = { ...prev, ...patch, updatedAt: new Date().toISOString() };
  cache.set(userId, next);
  try {
    localStorage.setItem(KEY(userId), JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  return next;
}

export function clearDraft(userId: ID): void {
  cache.set(userId, null);
  try {
    localStorage.removeItem(KEY(userId));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useKycDraft(userId: ID | undefined) {
  const draft = useSyncExternalStore(subscribe, () => (userId ? read(userId) : null), () => null);
  const update = useCallback((patch: Partial<KycDraft>) => (userId ? saveDraft(userId, patch) : null), [userId]);
  return { draft, update };
}

// ---------- pre-account registration state (phone verified, not yet registered) ----------

export interface PendingRegistration {
  phone: string;
  phoneVerifiedAt?: string;
  name?: string;
  email?: string;
  country?: string;
  isNrb?: boolean;
  referralCode?: string;
}

export function getPendingRegistration(): PendingRegistration | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingRegistration) : null;
  } catch {
    return null;
  }
}

export function savePendingRegistration(p: PendingRegistration | null): void {
  try {
    if (p) sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}
