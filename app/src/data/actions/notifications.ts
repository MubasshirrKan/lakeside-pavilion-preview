// Notifications: render templates and write delivery logs (in_app / email / sms).
// The SMS variant of report_ready only says a report is ready and to check email.

import { events } from '../../lib/events.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, NotificationChannel, NotificationLog, NotificationTemplate, User } from '../types.ts';
import { audit, requireStaff } from './admin.ts';

export type TemplateVars = Record<string, string | number | undefined>;

export function renderTemplate(text: string, vars: TemplateVars): string {
  return text.replace(/{{\s*(\w+)\s*}}/g, (_, k: string) => {
    const v = vars[k];
    return v === undefined || v === null ? '' : String(v);
  });
}

export function findTemplate(tx: Tx, key: string, channel: NotificationChannel): NotificationTemplate | undefined {
  return tx.s.templates[`tpl-${key}-${channel}`] ?? Object.values(tx.s.templates).find((t) => t.key === key && t.channel === channel);
}

export interface NotifyOptions {
  /** Restrict to channels; defaults to in_app + whatever the user enabled. */
  channels?: NotificationChannel[];
  /** Force delivery even when the user disabled a channel (operational notices). */
  force?: boolean;
  /** Link the log entries to a generated report (report_ready). */
  reportId?: ID;
}

/**
 * Send a templated notification inside a transaction. Returns the log entries.
 * in_app is always delivered; email/sms follow the user's preferences.
 */
export function notify(tx: Tx, userId: ID, key: string, vars: TemplateVars = {}, opts: NotifyOptions = {}): NotificationLog[] {
  const user: User | undefined = tx.s.users[userId] ?? tx.s.staff[userId];
  if (!user) return [];
  const channels: NotificationChannel[] = opts.channels ?? ['in_app', 'email', 'sms'];
  const logs: NotificationLog[] = [];
  const allVars: TemplateVars = { name: user.name, ...vars };
  for (const ch of channels) {
    if (!opts.force) {
      if (ch === 'email' && !user.notificationPrefs.email) continue;
      if (ch === 'sms' && !user.notificationPrefs.sms) continue;
      if (ch === 'in_app' && !user.notificationPrefs.inApp) continue;
    }
    const tpl = findTemplate(tx, key, ch);
    if (!tpl) continue;
    const bodySrc = user.lang === 'bn' && tpl.bodyBn ? tpl.bodyBn : tpl.body;
    const log: NotificationLog = {
      id: tx.id('nl'),
      userId,
      channel: ch,
      templateKey: key,
      subject: tpl.subject ? renderTemplate(tpl.subject, allVars) : undefined,
      body: renderTemplate(bodySrc, allVars),
      sentAt: tx.now,
      status: 'sent',
      read: ch !== 'in_app',
      reportId: opts.reportId,
    };
    tx.push('notifications', log, 'start');
    logs.push(log);
  }
  tx.defer(() => {
    for (const l of logs) events.emit('notification', l);
  });
  return logs;
}

/** Standalone send (own transaction). */
export function sendNotification(userId: ID, key: string, vars: TemplateVars = {}, opts: NotifyOptions = {}): Result<NotificationLog[]> {
  return runTx('notification.send', (tx) => notify(tx, userId, key, vars, opts), { targetId: userId });
}

export function markRead(userId: ID, ids?: ID[]): Result<number> {
  return runTx(
    'notification.read',
    (tx: Tx) => {
      let n = 0;
      const next = tx.s.notifications.map((l) => {
        if (l.userId === userId && l.channel === 'in_app' && !l.read && (!ids || ids.includes(l.id))) {
          n++;
          return { ...l, read: true };
        }
        return l;
      });
      tx.setArray('notifications', next);
      return n;
    },
    { targetId: userId },
  );
}

export function updatePreferences(userId: ID, prefs: Partial<User['notificationPrefs']>): Result<User> {
  return runTx(
    'notification.prefs',
    (tx: Tx) => {
      const u = tx.s.users[userId];
      if (!u) tx.fail('NOT_FOUND', 'User not found.');
      return tx.patch('users', userId, { notificationPrefs: { ...u.notificationPrefs, ...prefs } });
    },
    { targetId: userId },
  );
}

// ---------- admin: templates & broadcast ----------

export function upsertTemplate(actorId: ID, tpl: Omit<NotificationTemplate, 'id'> & { id?: ID }): Result<NotificationTemplate> {
  return runTx(
    'template.upsert',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'notifications.manage');
      if (tpl.key === 'report_ready' && tpl.channel === 'sms' && /{{\s*(amount|value|shares)\s*}}/.test(tpl.body)) {
        tx.fail('INVALID', 'The report_ready SMS must not contain financial details; it may only say the report is ready and to check email.');
      }
      const id = tpl.id ?? `tpl-${tpl.key}-${tpl.channel}`;
      const before = tx.s.templates[id];
      const next: NotificationTemplate = { ...tpl, id };
      tx.put('templates', next);
      audit.log(tx, { actorId, action: before ? 'template.update' : 'template.create', targetType: 'template', targetId: id, before, after: next });
      return next;
    },
    { actorId },
  );
}

export interface BroadcastInput {
  title: string;
  body: string;
  channels?: NotificationChannel[];
  /** Target: all approved users, holders of a property, owners only, or explicit ids. */
  audience: { kind: 'all' } | { kind: 'property'; propertyId: ID } | { kind: 'owners' } | { kind: 'users'; userIds: ID[] } | { kind: 'nrb' };
}

export function broadcast(actorId: ID, input: BroadcastInput): Result<{ recipients: number; logs: number }> {
  return runTx(
    'notification.broadcast',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'notifications.manage');
      let targets: ID[] = [];
      const users = Object.values(tx.s.users);
      switch (input.audience.kind) {
        case 'all':
          targets = users.filter((u) => u.registrationStatus === 'approved').map((u) => u.id);
          break;
        case 'owners':
          targets = users.filter((u) => u.role === 'owner').map((u) => u.id);
          break;
        case 'nrb':
          targets = users.filter((u) => u.isNrb && u.registrationStatus === 'approved').map((u) => u.id);
          break;
        case 'users':
          targets = input.audience.userIds;
          break;
        case 'property': {
          const pid = input.audience.propertyId;
          targets = Array.from(new Set(Object.values(tx.s.lots).filter((l) => l.propertyId === pid && l.status !== 'sold').map((l) => l.userId)));
          break;
        }
      }
      let logs = 0;
      for (const id of targets) logs += notify(tx, id, 'broadcast', { title: input.title, body: input.body }, { channels: input.channels }).length;
      audit.log(tx, { actorId, action: 'notification.broadcast', targetType: 'broadcast', targetId: input.title, after: { recipients: targets.length, audience: input.audience } });
      return { recipients: targets.length, logs };
    },
    { actorId },
  );
}
