// Auth: registration, OTP sign-in by phone, dev user switching, profile.

import { newId } from '../../lib/id.ts';
import { hashString } from '../rng.ts';
import { normalisePhone, selectUserByPhone } from '../selectors.ts';
import { getState, runTx, useStore, type Result, type Tx, err, ok } from '../store.ts';
import type { Currency, ID, Lang, User, UtmTags } from '../types.ts';
import { notify } from './notifications.ts';

export interface RegisterInput {
  name: string;
  nameBn?: string;
  phone: string;
  email: string;
  country?: string; // ISO-2, default BD
  isNrb?: boolean;
  lang?: Lang;
  currency?: Currency;
  referralCode?: string;
  /** Captured on the landing page; stored on the matching lead when present. */
  utm?: UtmTags;
  /**
   * Acquisition context read from the /register URL (`?ref=&utm_*`) and kept in
   * sessionStorage through the wizard. `ref` is looked up as a referral code but,
   * unlike `referralCode`, an unknown value does not block registration.
   */
  acquisition?: { ref?: string; utm?: UtmTags; landedAt?: string };
}

function makeReferralCode(name: string): string {
  const base = name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
  return `${base}${Math.floor(1000 + Math.random() * 9000)}`;
}

/** Create an investor account. Registration stays pending until an admin approves it; KYC starts as draft. */
export function register(input: RegisterInput): Result<User> {
  return runTx('auth.register', (tx) => {
    const phone = normalisePhone(input.phone);
    if (!/^\+\d{10,15}$/.test(phone)) tx.fail('INVALID_PHONE', 'Enter a valid mobile number.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) tx.fail('INVALID_EMAIL', 'Enter a valid email address.');
    if (!input.name || input.name.trim().length < 3) tx.fail('INVALID_NAME', 'Enter your full name as on your NID or passport.');
    if (selectUserByPhone(tx.s, phone)) tx.fail('DUPLICATE_PHONE', 'An account with this mobile number already exists. Sign in instead.');
    if (Object.values(tx.s.users).some((u) => u.email.toLowerCase() === input.email.toLowerCase())) tx.fail('DUPLICATE_EMAIL', 'An account with this email already exists.');

    let inviter: User | undefined;
    if (input.referralCode) {
      const code = input.referralCode.trim().toUpperCase();
      inviter = Object.values(tx.s.users).find((u) => u.referralCode.toUpperCase() === code);
      if (!inviter) tx.fail('INVALID_REFERRAL', 'That referral code was not recognised.');
    } else if (input.acquisition?.ref) {
      const code = input.acquisition.ref.trim().toUpperCase();
      inviter = Object.values(tx.s.users).find((u) => u.referralCode.toUpperCase() === code);
    }
    const utm: UtmTags | undefined = input.utm ?? input.acquisition?.utm;
    const acquisition = input.acquisition || utm ? { ref: input.acquisition?.ref ?? input.referralCode?.trim().toUpperCase(), utm, landedAt: input.acquisition?.landedAt } : undefined;

    const id = newId('u');
    const isNrb = input.isNrb ?? (input.country ? input.country !== 'BD' : false);
    const user: User = {
      id,
      role: 'investor',
      name: input.name.trim(),
      nameBn: input.nameBn,
      email: input.email.trim(),
      phone,
      country: input.country ?? 'BD',
      isNrb,
      lang: input.lang ?? 'en',
      currency: input.currency ?? (isNrb ? 'USD' : 'BDT'),
      createdAt: tx.now,
      registrationStatus: 'pending',
      kyc: { level: 0, status: 'draft', idType: isNrb ? 'passport' : 'nid', pep: false, documents: [] },
      referralCode: makeReferralCode(input.name),
      referredBy: inviter?.id,
      acquisition,
      twoFactor: false,
      leaderboardOptOut: false,
      notificationPrefs: { inApp: true, email: true, sms: true },
    };
    tx.put('users', user);

    if (inviter) {
      tx.put('referrals', {
        id: newId('ref'),
        inviterId: inviter.id,
        inviteeId: id,
        createdAt: tx.now,
        inviteeKycApproved: false,
        status: 'pending',
        fraudFlags: inviter.phone === phone || inviter.email.toLowerCase() === input.email.toLowerCase() ? ['self_referral'] : [],
      });
    }

    // link a lead with the same phone, if any
    const lead = Object.values(tx.s.leads).find((l) => normalisePhone(l.phone) === phone);
    if (lead && lead.stage !== 'invested') tx.patch('leads', lead.id, { stage: 'registered', utm: lead.utm ?? utm, email: lead.email ?? user.email, followUps: [...lead.followUps, { at: tx.now, by: id, note: 'Registered on the portal.' }] });

    notify(tx, id, 'welcome', { referralCode: user.referralCode });
    return user;
  });
}

// ---------- OTP (frontend-only: deterministic per phone and 10-minute bucket) ----------

const otpIssued = new Map<string, { code: string; expiresAt: number }>();

export function otpCodeFor(phone: string, at: number = Date.now()): string {
  const bucket = Math.floor(at / 600_000);
  return String(hashString(`${normalisePhone(phone)}:${bucket}`) % 1_000_000).padStart(6, '0');
}

/**
 * Issue an OTP for a phone. Returns the code in `devCode` because there is no SMS
 * gateway in this build; the UI may show it in a dev hint. Expires in 10 minutes.
 */
export function requestOtp(phone: string): Result<{ phone: string; devCode: string; expiresAt: string; known: boolean }> {
  const norm = normalisePhone(phone);
  if (!/^\+\d{10,15}$/.test(norm)) return err('INVALID_PHONE', 'Enter a valid mobile number.');
  const code = otpCodeFor(norm);
  const expiresAt = Date.now() + 600_000;
  otpIssued.set(norm, { code, expiresAt });
  const known = !!selectUserByPhone(getState(), norm);
  return ok({ phone: norm, devCode: code, expiresAt: new Date(expiresAt).toISOString(), known });
}

export function verifyOtp(phone: string, code: string): boolean {
  const norm = normalisePhone(phone);
  const issued = otpIssued.get(norm);
  const expected = issued && issued.expiresAt > Date.now() ? issued.code : otpCodeFor(norm);
  return code.trim() === expected;
}

/** Sign in by phone + OTP. Sets the session to the user (or staff) and returns them. */
export function loginByPhone(phone: string, otp: string): Result<User> {
  const user = selectUserByPhone(getState(), phone);
  if (!user) return err('NOT_FOUND', 'No account for this mobile number. Register first.');
  if (!verifyOtp(phone, otp)) return err('INVALID_OTP', 'That code is not correct or has expired.');
  if (user.registrationStatus === 'suspended') return err('SUSPENDED', 'This account is suspended. Contact support.');
  if (user.registrationStatus === 'rejected') return err('REJECTED', 'This registration was not approved. Contact support.');
  otpIssued.delete(normalisePhone(phone));
  signIn(user.id);
  return ok(user);
}

/** Set the session to a user id (portal or staff). Used after login and by the dev switcher. */
export function signIn(id: ID): Result<User> {
  const s = getState();
  const staff = s.staff[id];
  const user = s.users[id];
  if (staff) {
    useStore.getState().setSession({ staffId: id, lang: staff.lang, currency: staff.currency });
    return ok(staff);
  }
  if (user) {
    useStore.getState().setSession({ userId: id, lang: user.lang, currency: user.currency });
    return ok(user);
  }
  return err('NOT_FOUND', 'User not found.');
}

/** Dev-only convenience: switch the portal or admin session without OTP. */
export function devSwitchUser(id: ID): Result<User> {
  return signIn(id);
}

export function logout(scope: 'portal' | 'admin' | 'all' = 'all'): void {
  const patch: Partial<{ userId: null; staffId: null }> = {};
  if (scope === 'portal' || scope === 'all') patch.userId = null;
  if (scope === 'admin' || scope === 'all') patch.staffId = null;
  useStore.getState().setSession(patch);
}

// ---------- profile & preferences ----------

export function updateProfile(userId: ID, patch: Partial<Pick<User, 'name' | 'nameBn' | 'email' | 'avatarUrl' | 'lang' | 'currency' | 'leaderboardOptOut' | 'country'>>): Result<User> {
  const res = runTx(
    'profile.update',
    (tx: Tx) => {
      if (!tx.s.users[userId]) tx.fail('NOT_FOUND', 'User not found.');
      return tx.patch('users', userId, patch);
    },
    { targetId: userId },
  );
  if (res.ok) {
    const session = useStore.getState().session;
    if (session.userId === userId) useStore.getState().setSession({ lang: patch.lang ?? session.lang, currency: patch.currency ?? session.currency });
  }
  return res;
}

export function setTwoFactor(userId: ID, enabled: boolean): Result<User> {
  return runTx('profile.2fa', (tx) => tx.patch('users', userId, { twoFactor: enabled }), { targetId: userId });
}

export function setLanguage(lang: Lang): void {
  useStore.getState().setSession({ lang });
  const { userId } = useStore.getState().session;
  if (userId) runTx('profile.lang', (tx) => tx.patch('users', userId, { lang }), { targetId: userId });
}

export function setCurrency(currency: Currency): void {
  useStore.getState().setSession({ currency });
  const { userId } = useStore.getState().session;
  if (userId) runTx('profile.currency', (tx) => tx.patch('users', userId, { currency }), { targetId: userId });
}
