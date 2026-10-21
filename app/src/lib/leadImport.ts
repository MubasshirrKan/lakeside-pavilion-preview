// Import landing-site leads from the API server (GET /api/leads) into the data
// layer. The landing (5174) and the platform (5173) are different origins, so the
// landing POSTs its `lp:lead` payloads to the server and the platform polls here:
// once on boot (main.tsx) and every 60 s while Admin → Leads is open.

import { leads, type LeadSource } from '@/data';
import type { ImportedLead } from '@/data/actions/leads';
import { API_URL, PREVIEW_ONLY } from './config';

export interface LandingLeadPayload {
  id?: string;
  name: string;
  phone: string;
  email?: string;
  interest?: 'shares' | 'whole_unit' | 'both';
  source?: string;
  message?: string;
  transcript?: string;
  budgetBand?: string;
  preferredTime?: string;
  lang?: 'en' | 'bn';
  utm?: ImportedLead['utm'];
  createdAt?: string;
  ts?: string;
  receivedAt?: string;
}

const SOURCE_MAP: Record<string, LeadSource> = { landing: 'landing_form', form: 'landing_form', landing_form: 'landing_form', voice: 'voice', chatbot: 'chatbot', chat: 'chatbot', brochure: 'brochure', listing: 'listing', callback: 'callback', whatsapp: 'whatsapp', manual: 'manual' };

export function toImportedLead(p: LandingLeadPayload): ImportedLead | undefined {
  if (!p || typeof p.name !== 'string' || typeof p.phone !== 'string') return undefined;
  const createdAt = p.createdAt ?? p.ts ?? p.receivedAt;
  if (!createdAt || Number.isNaN(Date.parse(createdAt))) return undefined;
  return {
    name: p.name,
    phone: p.phone,
    email: p.email,
    interest: p.interest,
    source: SOURCE_MAP[p.source ?? 'landing_form'] ?? 'landing_form',
    message: p.message,
    transcript: p.transcript,
    budgetBand: p.budgetBand,
    preferredTime: p.preferredTime,
    lang: p.lang,
    utm: p.utm,
    createdAt: new Date(createdAt).toISOString(),
  };
}

export interface ImportResult {
  ok: boolean;
  imported: number;
  skipped: number;
  fetched: number;
  error?: string;
}

let inflight: Promise<ImportResult> | null = null;

/** Fetch `/api/leads` and import anything not yet seen. Safe to call often; concurrent calls share one request. */
export function importLandingLeads(): Promise<ImportResult> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      let data: { leads?: LandingLeadPayload[] } | LandingLeadPayload[];
      if (PREVIEW_ONLY) {
        // Single-origin preview: demonstrate the lead handoff locally, without any API.
        data = JSON.parse(localStorage.getItem('lp:leads') || '[]');
      } else {
        const res = await fetch(`${API_URL}/api/leads`, { headers: { Accept: 'application/json' } });
        if (!res.ok) return { ok: false, imported: 0, skipped: 0, fetched: 0, error: `HTTP ${res.status}` };
        data = await res.json();
      }
      const list = Array.isArray(data) ? data : Array.isArray(data.leads) ? data.leads : [];
      const items = list.map(toImportedLead).filter((x): x is ImportedLead => !!x);
      if (!items.length) return { ok: true, imported: 0, skipped: 0, fetched: list.length };
      const r = leads.importLeads(items);
      if (!r.ok) return { ok: false, imported: 0, skipped: 0, fetched: list.length, error: r.error };
      return { ok: true, imported: r.data.imported, skipped: r.data.skipped, fetched: list.length };
    } catch (e) {
      return { ok: false, imported: 0, skipped: 0, fetched: 0, error: e instanceof Error ? e.message : String(e) };
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
