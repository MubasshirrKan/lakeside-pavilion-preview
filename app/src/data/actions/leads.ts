// Leads CRM: create from listing / chatbot / voice / form with UTM, stage
// changes, assignment, follow-ups, transcripts.

import { normalisePhone } from '../selectors.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Lead, LeadSource, LeadStage } from '../types.ts';
import { audit, requireStaff } from './admin.ts';
import { notify } from './notifications.ts';

export interface CreateLeadInput {
  name: string;
  phone: string;
  email?: string;
  interest?: Lead['interest'];
  budgetBand?: string;
  preferredTime?: string;
  propertyId?: ID;
  source: LeadSource;
  utm?: Lead['utm'];
  transcript?: string;
  message?: string;
  lang?: 'en' | 'bn';
}

const STAGE_ORDER: LeadStage[] = ['new', 'contacted', 'qualified', 'registered', 'invested', 'lost'];

/** Public: create a lead (no auth). Duplicate phone within 7 days appends to the existing lead instead. */
export function createLead(input: CreateLeadInput): Result<Lead> {
  return runTx('lead.create', (tx) => createLeadIn(tx, input));
}

/** A lead captured on the landing site and fetched from the API server (`GET /api/leads`). */
export interface ImportedLead extends CreateLeadInput {
  /** When the landing captured it (ISO). Part of the de-duplication key. */
  createdAt: string;
}

/** De-duplication key for imported leads: normalised phone + capture time. */
export function importKey(phone: string, createdAt: string): string {
  return `${normalisePhone(phone ?? '')}|${createdAt}`;
}

/**
 * Import landing leads. Each item is keyed by `phone|createdAt`; keys already in
 * `state.importedLeads` are skipped, invalid items are recorded as skipped so they
 * are not retried on every poll. Returns the number of leads created or merged.
 */
export function importLeads(items: ImportedLead[]): Result<{ imported: number; skipped: number }> {
  return runTx('lead.import', (tx) => {
    const seen = { ...(tx.s.importedLeads ?? {}) };
    let imported = 0;
    let skipped = 0;
    for (const item of items) {
      const key = importKey(item.phone, item.createdAt);
      if (seen[key]) continue;
      seen[key] = true;
      try {
        createLeadIn(tx, item, item.createdAt);
        imported++;
      } catch {
        skipped++;
      }
    }
    tx.s.importedLeads = seen;
    return { imported, skipped };
  });
}

function createLeadIn(tx: Tx, input: CreateLeadInput, createdAt?: string): Lead {
  {
    if (!input.name?.trim() || input.name.trim().length < 2) tx.fail('INVALID_NAME', 'Enter your name.');
    const phone = normalisePhone(input.phone ?? '');
    if (!/^\+\d{10,15}$/.test(phone)) tx.fail('INVALID_PHONE', 'Enter a valid phone number.');
    const recent = Object.values(tx.s.leads).find((l) => normalisePhone(l.phone) === phone && tx.nowMs - new Date(l.createdAt).getTime() < 7 * 86_400_000 && l.stage !== 'lost');
    if (recent) {
      const note = `${input.source}${input.propertyId ? ` (${tx.s.properties[input.propertyId]?.name ?? input.propertyId})` : ''}: ${input.message ?? input.transcript?.slice(0, 200) ?? 'new enquiry'}`;
      return tx.patch('leads', recent.id, {
        followUps: [...recent.followUps, { at: tx.now, by: 'system', note }],
        transcript: input.transcript ? `${recent.transcript ? `${recent.transcript}\n\n` : ''}${input.transcript}` : recent.transcript,
        propertyId: recent.propertyId ?? input.propertyId,
        interest: input.interest ?? recent.interest,
        lang: recent.lang ?? input.lang,
      });
    }
    const lead: Lead = {
      id: tx.id('lead'),
      name: input.name.trim(),
      phone,
      email: input.email?.trim() || undefined,
      interest: input.interest ?? 'shares',
      budgetBand: input.budgetBand,
      preferredTime: input.preferredTime,
      propertyId: input.propertyId,
      source: input.source,
      utm: input.utm,
      stage: 'new',
      transcript: input.transcript ?? (input.message ? `Message: ${input.message}` : undefined),
      followUps: [],
      createdAt: createdAt && !Number.isNaN(Date.parse(createdAt)) ? new Date(createdAt).toISOString() : tx.now,
      lang: input.lang,
    };
    tx.put('leads', lead);
    // in-app ping to support staff
    for (const s of Object.values(tx.s.staff)) {
      if (s.adminRole === 'support' || s.adminRole === 'super_admin') notify(tx, s.id, 'broadcast', { title: `New lead (${input.source})`, body: `${lead.name}, ${lead.interest.replace('_', ' ')}${lead.propertyId ? `, ${tx.s.properties[lead.propertyId]?.name ?? ''}` : ''}` }, { channels: ['in_app'] });
    }
    return lead;
  }
}

export function updateLeadStage(actorId: ID, leadId: ID, stage: LeadStage, note?: string): Result<Lead> {
  return runTx(
    'lead.stage',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leads.manage');
      const l = tx.s.leads[leadId];
      if (!l) tx.fail('NOT_FOUND', 'Lead not found.');
      if (stage === 'lost' && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Say why the lead was lost.');
      const next = tx.patch('leads', leadId, { stage, followUps: note?.trim() ? [...l.followUps, { at: tx.now, by: actorId, note: `Stage ${l.stage} -> ${stage}: ${note.trim()}` }] : l.followUps });
      audit.log(tx, { actorId, action: 'lead.stage', targetType: 'lead', targetId: leadId, before: { stage: l.stage }, after: { stage }, note });
      return next;
    },
    { actorId, targetId: leadId },
  );
}

export function assignLead(actorId: ID, leadId: ID, assigneeId: ID | undefined): Result<Lead> {
  return runTx(
    'lead.assign',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leads.manage');
      const l = tx.s.leads[leadId];
      if (!l) tx.fail('NOT_FOUND', 'Lead not found.');
      if (assigneeId && !tx.s.staff[assigneeId]) tx.fail('NOT_FOUND', 'Assignee must be a staff member.');
      const next = tx.patch('leads', leadId, { assigneeId, stage: l.stage === 'new' && assigneeId ? 'contacted' : l.stage });
      audit.log(tx, { actorId, action: 'lead.assign', targetType: 'lead', targetId: leadId, before: { assigneeId: l.assigneeId }, after: { assigneeId } });
      if (assigneeId && assigneeId !== actorId) notify(tx, assigneeId, 'broadcast', { title: 'Lead assigned to you', body: `${l.name} (${l.source})` }, { channels: ['in_app'] });
      return next;
    },
    { actorId, targetId: leadId },
  );
}

export function addFollowUp(actorId: ID, leadId: ID, note: string, nextAt?: string): Result<Lead> {
  return runTx(
    'lead.followup',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leads.manage');
      const l = tx.s.leads[leadId];
      if (!l) tx.fail('NOT_FOUND', 'Lead not found.');
      if (!note?.trim()) tx.fail('INVALID', 'Enter a note.');
      const stage = l.stage === 'new' ? 'contacted' : l.stage;
      return tx.patch('leads', leadId, { followUps: [...l.followUps, { at: tx.now, by: actorId, note: note.trim(), nextAt }], stage, assigneeId: l.assigneeId ?? actorId });
    },
    { actorId, targetId: leadId },
  );
}

export function updateLead(actorId: ID, leadId: ID, patch: Partial<Pick<Lead, 'name' | 'email' | 'interest' | 'budgetBand' | 'preferredTime' | 'propertyId' | 'utm'>>): Result<Lead> {
  return runTx(
    'lead.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'leads.manage');
      if (!tx.s.leads[leadId]) tx.fail('NOT_FOUND', 'Lead not found.');
      const next = tx.patch('leads', leadId, patch);
      audit.log(tx, { actorId, action: 'lead.update', targetType: 'lead', targetId: leadId, after: patch });
      return next;
    },
    { actorId, targetId: leadId },
  );
}

/** Append to a lead's transcript (chatbot / voice sessions). No auth: keyed by lead id. */
export function appendTranscript(leadId: ID, text: string): Result<Lead> {
  return runTx(
    'lead.transcript',
    (tx: Tx) => {
      const l = tx.s.leads[leadId];
      if (!l) tx.fail('NOT_FOUND', 'Lead not found.');
      return tx.patch('leads', leadId, { transcript: `${l.transcript ? `${l.transcript}\n` : ''}${text}` });
    },
    { targetId: leadId },
  );
}

/** Leads due for follow-up (nextAt in the past, not invested/lost). */
export function dueFollowUps(leads: Record<ID, Lead>, on: Date = new Date()): Lead[] {
  return Object.values(leads).filter((l) => {
    if (l.stage === 'invested' || l.stage === 'lost') return false;
    const last = l.followUps[l.followUps.length - 1];
    return !!last?.nextAt && new Date(last.nextAt).getTime() <= on.getTime();
  });
}

export { STAGE_ORDER as LEAD_STAGES };
