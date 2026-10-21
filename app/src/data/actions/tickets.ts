// Support tickets and callback booking.

import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, SupportTicket } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { createLead } from './leads.ts';
import { notify } from './notifications.ts';

export function createTicket(userId: ID, subject: string, text: string): Result<SupportTicket> {
  return runTx(
    'ticket.create',
    (tx: Tx) => {
      requireUser(tx, userId);
      if (!subject?.trim()) tx.fail('INVALID', 'Enter a subject.');
      if (!text?.trim()) tx.fail('INVALID', 'Describe the issue.');
      const ticket: SupportTicket = { id: tx.id('tkt'), userId, subject: subject.trim(), status: 'open', messages: [{ by: userId, at: tx.now, text: text.trim() }], createdAt: tx.now };
      tx.put('tickets', ticket);
      for (const s of Object.values(tx.s.staff)) if (s.adminRole === 'support') notify(tx, s.id, 'broadcast', { title: `New ticket: ${ticket.subject}`, body: text.trim().slice(0, 140) }, { channels: ['in_app'] });
      notify(tx, userId, 'broadcast', { title: `Ticket received: ${ticket.subject}`, body: `Reference ${ticket.id}. We usually reply within one working day.` }, { channels: ['in_app', 'email'] });
      return ticket;
    },
    { targetId: userId },
  );
}

/** Reply as the ticket owner or as staff. Staff replies move the ticket to pending (awaiting user). */
export function replyTicket(byId: ID, ticketId: ID, text: string): Result<SupportTicket> {
  return runTx(
    'ticket.reply',
    (tx: Tx) => {
      const t = tx.s.tickets[ticketId];
      if (!t) tx.fail('NOT_FOUND', 'Ticket not found.');
      const isStaff = !!tx.s.staff[byId];
      if (!isStaff && t.userId !== byId) tx.fail('FORBIDDEN', 'This ticket is not yours.');
      if (isStaff) requireStaff(tx, byId, 'tickets.manage');
      if (!text?.trim()) tx.fail('INVALID', 'Enter a message.');
      const next = tx.patch('tickets', ticketId, { messages: [...t.messages, { by: byId, at: tx.now, text: text.trim() }], status: isStaff ? 'pending' : 'open' });
      if (isStaff) notify(tx, t.userId, 'broadcast', { title: `Reply on: ${t.subject}`, body: text.trim().slice(0, 200) }, { channels: ['in_app', 'email'] });
      return next;
    },
    { targetId: ticketId },
  );
}

export function setTicketStatus(actorId: ID, ticketId: ID, status: SupportTicket['status'], note?: string): Result<SupportTicket> {
  return runTx(
    'ticket.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'tickets.manage');
      const t = tx.s.tickets[ticketId];
      if (!t) tx.fail('NOT_FOUND', 'Ticket not found.');
      const next = tx.patch('tickets', ticketId, { status, messages: note?.trim() ? [...t.messages, { by: actorId, at: tx.now, text: note.trim() }] : t.messages });
      audit.log(tx, { actorId, action: 'ticket.status', targetType: 'ticket', targetId: ticketId, before: { status: t.status }, after: { status }, note });
      if (status === 'closed') notify(tx, t.userId, 'broadcast', { title: `Ticket closed: ${t.subject}`, body: note ?? 'Reply to reopen if anything else is needed.' }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: ticketId },
  );
}

/** Book a callback: creates a ticket for the signed-in user and a callback lead for the CRM. */
export function bookCallback(input: { userId?: ID; name: string; phone: string; preferredTime: string; topic: string; propertyId?: ID; lang?: 'en' | 'bn' }): Result<{ ticket?: SupportTicket; leadId?: ID }> {
  const lead = createLead({ name: input.name, phone: input.phone, source: 'callback', preferredTime: input.preferredTime, propertyId: input.propertyId, message: input.topic, interest: 'shares', lang: input.lang });
  if (!lead.ok) return lead as unknown as Result<{ ticket?: SupportTicket; leadId?: ID }>;
  if (!input.userId) return { ok: true, data: { leadId: lead.data.id } };
  const ticket = createTicket(input.userId, `Callback request: ${input.topic}`, `Please call ${input.phone} at ${input.preferredTime}.`);
  return ticket.ok ? { ok: true, data: { ticket: ticket.data, leadId: lead.data.id } } : (ticket as unknown as Result<{ ticket?: SupportTicket; leadId?: ID }>);
}
