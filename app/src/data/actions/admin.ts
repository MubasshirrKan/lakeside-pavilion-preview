// Admin plumbing: audit log, permissions, staff & roles, settings.

import { runTx, type Result, type Tx } from '../store.ts';
import { DEFAULT_SETTINGS } from '../rules.ts';
import { newId } from '../../lib/id.ts';
import type { AdminRole, AuditEntry, ID, ISODate, PlatformSettings, User } from '../types.ts';

// ---------- permissions ----------

export type Permission =
  | 'registrations.review'
  | 'kyc.review'
  | 'payments.verify'
  | 'payments.check'
  | 'pricing.manage'
  | 'inventory.manage'
  | 'trades.approve'
  | 'rules.publish'
  | 'properties.manage'
  | 'paperwork.manage'
  | 'affiliate.manage'
  | 'affiliate.flag'
  | 'payouts.manage'
  | 'news.publish'
  | 'notices.publish'
  | 'community.moderate'
  | 'elections.manage'
  | 'leaderboard.manage'
  | 'notifications.manage'
  | 'leads.manage'
  | 'reports.generate'
  | 'tickets.manage'
  | 'staff.manage'
  | 'settings.manage'
  | 'audit.read'
  | 'owner.manage';

const MATRIX: Record<AdminRole, Permission[] | '*'> = {
  super_admin: '*',
  compliance: ['registrations.review', 'kyc.review', 'affiliate.flag', 'affiliate.manage', 'audit.read', 'reports.generate', 'leaderboard.manage'],
  finance: ['payments.verify', 'payments.check', 'pricing.manage', 'inventory.manage', 'trades.approve', 'payouts.manage', 'reports.generate', 'audit.read'],
  property_manager: ['properties.manage', 'paperwork.manage', 'notices.publish', 'news.publish', 'owner.manage', 'reports.generate'],
  community_moderator: ['community.moderate', 'elections.manage', 'notices.publish', 'news.publish', 'leaderboard.manage'],
  support: ['tickets.manage', 'leads.manage', 'notifications.manage'],
};

export function can(role: AdminRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  const allowed = MATRIX[role];
  return allowed === '*' || allowed.includes(permission);
}

export function permissionsOf(role: AdminRole): Permission[] {
  const allowed = MATRIX[role];
  if (allowed === '*') {
    const all = new Set<Permission>();
    for (const r of Object.values(MATRIX)) if (r !== '*') r.forEach((p) => all.add(p));
    return Array.from(all);
  }
  return allowed;
}

/** Resolve a staff user inside a transaction and check a permission; fails the tx otherwise. */
export function requireStaff(tx: Tx, actorId: ID | undefined, permission?: Permission): User {
  if (!actorId) tx.fail('UNAUTHENTICATED', 'Sign in as staff to perform this action.');
  const staff = tx.s.staff[actorId];
  if (!staff || staff.role !== 'admin') tx.fail('FORBIDDEN', 'This action requires a staff account.');
  if (staff.registrationStatus === 'suspended') tx.fail('FORBIDDEN', 'This staff account is suspended.');
  if (permission && !can(staff.adminRole, permission)) tx.fail('FORBIDDEN', `Role ${staff.adminRole} cannot ${permission}.`);
  return staff;
}

export function requireUser(tx: Tx, userId: ID | undefined): User {
  if (!userId) tx.fail('UNAUTHENTICATED', 'Sign in to continue.');
  const u = tx.s.users[userId];
  if (!u) tx.fail('NOT_FOUND', 'User not found.');
  if (u.registrationStatus === 'suspended') tx.fail('FORBIDDEN', 'This account is suspended.');
  return u;
}

// ---------- audit ----------

export interface AuditInput {
  actorId: ID;
  action: string;
  targetType: string;
  targetId: ID;
  before?: unknown;
  after?: unknown;
  note?: string;
  at?: ISODate;
}

/**
 * audit.log(tx, input): write inside a running transaction (preferred).
 * audit.record(input): standalone entry in its own transaction.
 */
export const audit = {
  log(tx: Tx, input: AuditInput): AuditEntry {
    const actor = tx.actor(input.actorId);
    return tx.audit({
      actorId: input.actorId,
      actorRole: actor?.adminRole ?? actor?.role ?? 'admin',
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      before: input.before,
      after: input.after,
      note: input.note,
      at: input.at,
    });
  },
  record(input: AuditInput): Result<AuditEntry> {
    return runTx('audit.record', (tx) => audit.log(tx, input), { actorId: input.actorId, targetId: input.targetId });
  },
};

// ---------- staff & roles ----------

export interface StaffInput {
  name: string;
  nameBn?: string;
  email: string;
  phone: string;
  adminRole: AdminRole;
}

export function createStaff(actorId: ID, input: StaffInput): Result<User> {
  return runTx(
    'staff.create',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'staff.manage');
      if (Object.values(tx.s.staff).some((s) => s.email === input.email)) tx.fail('DUPLICATE', 'A staff member with this email exists.');
      const id = newId('a');
      const user: User = {
        id,
        role: 'admin',
        adminRole: input.adminRole,
        name: input.name,
        nameBn: input.nameBn,
        email: input.email,
        phone: input.phone,
        country: 'BD',
        isNrb: false,
        lang: 'en',
        currency: 'BDT',
        createdAt: tx.now,
        approvedAt: tx.now,
        registrationStatus: 'approved',
        kyc: { level: 2, status: 'approved', idType: 'nid', pep: false, documents: [] },
        referralCode: `STAFF${id.slice(-4).toUpperCase()}`,
        twoFactor: true,
        leaderboardOptOut: true,
        notificationPrefs: { inApp: true, email: true, sms: false },
      };
      tx.put('staff', user);
      audit.log(tx, { actorId, action: 'staff.create', targetType: 'staff', targetId: id, after: { name: input.name, adminRole: input.adminRole } });
      return user;
    },
    { actorId },
  );
}

export function updateStaffRole(actorId: ID, staffId: ID, adminRole: AdminRole): Result<User> {
  return runTx(
    'staff.role',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'staff.manage');
      const before = tx.s.staff[staffId];
      if (!before) tx.fail('NOT_FOUND', 'Staff member not found.');
      if (staffId === actorId && adminRole !== 'super_admin') tx.fail('INVALID', 'You cannot remove your own super admin role.');
      const after = tx.patch('staff', staffId, { adminRole });
      audit.log(tx, { actorId, action: 'staff.role', targetType: 'staff', targetId: staffId, before: { adminRole: before.adminRole }, after: { adminRole } });
      return after;
    },
    { actorId, targetId: staffId },
  );
}

export function setStaffStatus(actorId: ID, staffId: ID, status: 'approved' | 'suspended'): Result<User> {
  return runTx(
    'staff.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'staff.manage');
      if (staffId === actorId) tx.fail('INVALID', 'You cannot suspend yourself.');
      const after = tx.patch('staff', staffId, { registrationStatus: status });
      audit.log(tx, { actorId, action: status === 'suspended' ? 'staff.suspend' : 'staff.reactivate', targetType: 'staff', targetId: staffId });
      return after;
    },
    { actorId, targetId: staffId },
  );
}

// ---------- settings ----------

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function mergeChannels(base: PlatformSettings['paymentChannels'], patch: DeepPartial<PlatformSettings>['paymentChannels']): PlatformSettings['paymentChannels'] {
  if (!base) return patch as PlatformSettings['paymentChannels'];
  if (!patch) return base;
  const mfs = (k: 'bkash' | 'nagad' | 'rocket' | 'upay') => ({ ...base[k], ...(patch[k] ?? {}) });
  return {
    ...base,
    bkash: mfs('bkash'),
    nagad: mfs('nagad'),
    rocket: mfs('rocket'),
    upay: mfs('upay'),
    bank: { ...base.bank, ...(patch.bank ?? {}) },
    bankRails: { ...base.bankRails, ...(patch.bankRails ?? {}) },
    payOrderPayee: patch.payOrderPayee ?? base.payOrderPayee,
    etaHours: { ...base.etaHours, ...(patch.etaHours ?? {}) },
  } as NonNullable<PlatformSettings['paymentChannels']>;
}

function mergeOffice(base: PlatformSettings['office'], patch: DeepPartial<PlatformSettings>['office']): PlatformSettings['office'] {
  if (!base) return patch as PlatformSettings['office'];
  if (!patch) return base;
  return { ...base, ...patch, hours: { ...base.hours, ...(patch.hours ?? {}) } } as NonNullable<PlatformSettings['office']>;
}

export function updateSettings(actorId: ID, patch: DeepPartial<PlatformSettings>, note?: string): Result<PlatformSettings> {
  return runTx(
    'settings.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'settings.manage');
      const before = tx.s.settings ?? DEFAULT_SETTINGS;
      const after: PlatformSettings = {
        ...before,
        ...patch,
        purchaseFees: { ...before.purchaseFees, ...(patch.purchaseFees ?? {}) },
        engine: { ...before.engine, ...(patch.engine ?? {}) },
        leaderboard: { ...before.leaderboard, ...(patch.leaderboard ?? {}), hiddenUserIds: (patch.leaderboard?.hiddenUserIds as ID[] | undefined) ?? before.leaderboard.hiddenUserIds },
        contact: { ...before.contact, ...(patch.contact ?? {}) },
        paymentChannels: mergeChannels(before.paymentChannels ?? DEFAULT_SETTINGS.paymentChannels, patch.paymentChannels),
        office: mergeOffice(before.office ?? DEFAULT_SETTINGS.office, patch.office),
      } as PlatformSettings;
      tx.s.settings = after;
      audit.log(tx, { actorId, action: 'settings.update', targetType: 'settings', targetId: 'platform', before, after, note });
      return after;
    },
    { actorId },
  );
}

/** Leaderboard controls: hide/unhide a user or force opt-out. */
export function setLeaderboardVisibility(actorId: ID, userId: ID, hidden: boolean): Result<void> {
  return runTx(
    'leaderboard.visibility',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leaderboard.manage');
      const settings = tx.s.settings ?? DEFAULT_SETTINGS;
      const set = new Set(settings.leaderboard.hiddenUserIds);
      if (hidden) set.add(userId);
      else set.delete(userId);
      tx.s.settings = { ...settings, leaderboard: { ...settings.leaderboard, hiddenUserIds: Array.from(set) } };
      audit.log(tx, { actorId, action: hidden ? 'leaderboard.hide' : 'leaderboard.unhide', targetType: 'user', targetId: userId });
    },
    { actorId, targetId: userId },
  );
}

export function setLeaderboardEnabled(actorId: ID, enabled: boolean): Result<void> {
  return runTx(
    'leaderboard.enabled',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leaderboard.manage');
      const settings = tx.s.settings ?? DEFAULT_SETTINGS;
      tx.s.settings = { ...settings, leaderboard: { ...settings.leaderboard, enabled } };
      audit.log(tx, { actorId, action: 'leaderboard.toggle', targetType: 'settings', targetId: 'leaderboard', after: { enabled } });
    },
    { actorId },
  );
}
