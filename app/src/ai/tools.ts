// Client-side tools. Definitions go to /api/chat (Anthropic schema) and the
// realtime session (function schema); execution happens in the browser against
// the data layer via dataBridge, and results go back as tool_result blocks.

import type { ReportKind } from '@/data/types';
import {
  adminKpis,
  affiliateRules,
  buyBackWindowInfo,
  createLead,
  downsample,
  draftReport,
  financialAnalysis,
  findProperty,
  kycQueue,
  leadFunnel,
  paymentQueue,
  portfolioSummary,
  portfolioValueSeries,
  priceHistory,
  settings,
  shareRules,
} from './dataBridge';
import type { AIContext, ToolDefinition, ToolRunContext } from './types';

const obj = (properties: Record<string, unknown>, required: string[] = []): ToolDefinition['input_schema'] => ({ type: 'object', properties, required });

export const TOOL_DEFS: Record<string, ToolDefinition> = {
  get_property: {
    name: 'get_property',
    description: 'Get live facts about one Lakeside Pavilion listing: prices, minimum shares, availability, construction progress, amenities, documents. Accepts a slug, id, type (suite, apartment, retail, restaurant, gym) or part of the name.',
    input_schema: obj({ slugOrId: { type: 'string', description: 'Slug, id, type or name fragment' } }, ['slugOrId']),
  },
  get_price_history: {
    name: 'get_price_history',
    description: 'Published sell and buy-back price history for a property, oldest first (max 40 points). Use for charts and trend questions. Historical only.',
    input_schema: obj({ propertyId: { type: 'string', description: 'Property id or slug' }, days: { type: 'integer', description: 'Look-back window in days (default 90, max 730)' } }, ['propertyId']),
  },
  explain_rule: {
    name: 'explain_rule',
    description: 'Return the current platform rule text for a topic so you can explain it precisely.',
    input_schema: obj({ topic: { type: 'string', enum: ['maturity', 'penalty', 'buyback_window', 'affiliate', 'kyc', 'fees', 'payments'] } }, ['topic']),
  },
  create_lead: {
    name: 'create_lead',
    description: 'Save a call-back request for the sales team. Call once, only after the person has given a name and a phone number (Bangladesh +880 or international). The conversation transcript is attached automatically.',
    input_schema: obj(
      {
        name: { type: 'string' },
        phone: { type: 'string', description: 'E.164 preferred, e.g. +8801712345678' },
        email: { type: 'string' },
        interest: { type: 'string', enum: ['shares', 'whole_unit', 'both'] },
        propertyId: { type: 'string', description: 'Property id/slug if they named one' },
        note: { type: 'string', description: 'Short summary of what they want and preferred call time' },
      },
      ['name', 'phone'],
    ),
  },
  get_portfolio: {
    name: 'get_portfolio',
    description: "The signed-in user's own portfolio: value, invested, lots with maturity states and penalties, pending orders and payments, purchases. Optionally includes a value series for charts.",
    input_schema: obj({ userId: { type: 'string', description: 'Ignored for safety; the signed-in user is always used' }, includeSeries: { type: 'boolean', description: 'Include 90-day portfolio value series' } }),
  },
  draft_report: {
    name: 'draft_report',
    description: 'Build the structured data for a report over a period so you can narrate it. Kinds: portfolio_statement, tax_summary, trade_history, appreciation, owner_statement (own data); admin_monthly (console only).',
    input_schema: obj(
      {
        kind: { type: 'string', enum: ['portfolio_statement', 'tax_summary', 'trade_history', 'appreciation', 'owner_statement', 'admin_monthly'] },
        periodFrom: { type: 'string', description: 'ISO date, e.g. 2026-07-01' },
        periodTo: { type: 'string', description: 'ISO date, e.g. 2026-09-30' },
      },
      ['kind', 'periodFrom', 'periodTo'],
    ),
  },
  get_platform_kpis: {
    name: 'get_platform_kpis',
    description: 'Platform-wide aggregates: AUM, investor counts, queues, today\'s trades, alerts.',
    input_schema: obj({}),
  },
  get_kyc_queue: {
    name: 'get_kyc_queue',
    description: 'KYC review queue summary and the oldest items (names and status only).',
    input_schema: obj({ limit: { type: 'integer' } }),
  },
  get_payment_queue: {
    name: 'get_payment_queue',
    description: 'Payments awaiting verification: totals, by method, SLA breaches, maker-checker items.',
    input_schema: obj({ limit: { type: 'integer' } }),
  },
  get_lead_funnel: {
    name: 'get_lead_funnel',
    description: 'Lead funnel by stage, source and UTM, with recent leads.',
    input_schema: obj({}),
  },
  confirm_action: {
    name: 'confirm_action',
    description: 'Show a confirmation card (green tick + OK) after you completed a task for the person: a lead captured, a page/link shown, a document pointed to, or a callback booked. Call it once per completed task, right after your one-line confirmation and before the closing question.',
    input_schema: obj({ kind: { type: 'string', enum: ['lead', 'page', 'document', 'callback'] }, summary: { type: 'string', description: 'One short line of what was done, in the user\'s language' } }, ['kind', 'summary']),
  },
  show_link: {
    name: 'show_link',
    description: 'Show a link card and open the target: in-app paths (e.g. /register, /market, /market/<slug>, /contact, /support/guide) navigate inside the app; full http(s) URLs open in a new tab. Use when the person asks for a page, the brochure or a document.',
    input_schema: obj({ url: { type: 'string', description: 'In-app path starting with / or a full URL' }, label: { type: 'string', description: 'Short label for the card, in the user\'s language' } }, ['url', 'label']),
  },
  end_conversation: {
    name: 'end_conversation',
    description: 'End the chat/call. Call ONLY after a completed task when the person said no to "anything else?" or stayed silent, immediately after saying you are ending in three seconds. Never call it after general questions.',
    input_schema: obj({ reason: { type: 'string', enum: ['done', 'no_reply', 'user_request'] } }),
  },
  financial_analysis: {
    name: 'financial_analysis',
    description: 'Computed per-property series for narration: price change, annualised movement, spread, sold %, AUM, investors, monthly buy/sell volume, 30-point price series. Optional propertyId filters to one listing.',
    input_schema: obj({ propertyId: { type: 'string' }, days: { type: 'integer', description: 'Look-back (default 180)' } }),
  },
};

/** UI-only tools handled by the completion flow (no data access). */
export const UI_TOOLS = ['confirm_action', 'show_link', 'end_conversation'] as const;
export const isUiTool = (name: string): boolean => (UI_TOOLS as readonly string[]).includes(name);

const FLOW_TOOLS = [...UI_TOOLS];
const PUBLIC_TOOLS = ['get_property', 'get_price_history', 'explain_rule', 'create_lead', ...FLOW_TOOLS];
const INVESTOR_TOOLS = [...PUBLIC_TOOLS, 'get_portfolio', 'draft_report'];
const ADMIN_TOOLS = ['get_property', 'get_price_history', 'explain_rule', 'get_platform_kpis', 'get_kyc_queue', 'get_payment_queue', 'get_lead_funnel', 'financial_analysis', 'draft_report', 'confirm_action', 'show_link'];
const VOICE_PUBLIC_TOOLS = ['get_property', 'explain_rule', 'create_lead', ...FLOW_TOOLS];
const VOICE_INVESTOR_TOOLS = [...VOICE_PUBLIC_TOOLS, 'get_portfolio'];

export function toolsFor(context: AIContext, mode: 'chat' | 'voice' = 'chat'): ToolDefinition[] {
  const names = mode === 'voice' ? (context === 'investor' ? VOICE_INVESTOR_TOOLS : VOICE_PUBLIC_TOOLS) : context === 'admin' ? ADMIN_TOOLS : context === 'investor' ? INVESTOR_TOOLS : PUBLIC_TOOLS;
  return names.map((n) => TOOL_DEFS[n]);
}

/** Realtime API function-tool shape. */
export function realtimeToolsFor(context: AIContext) {
  return toolsFor(context, 'voice').map((t) => ({ type: 'function' as const, name: t.name, description: t.description, parameters: t.input_schema }));
}

/** Human label for the running-tool chip. */
export function toolLabel(name: string, lang: 'en' | 'bn'): string {
  const en: Record<string, string> = {
    get_property: 'Looking up the listing',
    get_price_history: 'Fetching price history',
    explain_rule: 'Checking the rules',
    create_lead: 'Saving your call-back request',
    get_portfolio: 'Reading your portfolio',
    draft_report: 'Preparing report data',
    get_platform_kpis: 'Loading platform KPIs',
    get_kyc_queue: 'Loading the KYC queue',
    get_payment_queue: 'Loading the payment queue',
    get_lead_funnel: 'Loading the lead funnel',
    financial_analysis: 'Running the analysis',
    confirm_action: 'Confirming',
    show_link: 'Opening the page',
    end_conversation: 'Wrapping up',
  };
  const bn: Record<string, string> = {
    get_property: 'লিস্টিং খোঁজা হচ্ছে',
    get_price_history: 'দামের ইতিহাস আনা হচ্ছে',
    explain_rule: 'নিয়ম যাচাই করা হচ্ছে',
    create_lead: 'আপনার কল-ব্যাক অনুরোধ সংরক্ষণ হচ্ছে',
    get_portfolio: 'আপনার পোর্টফোলিও পড়া হচ্ছে',
    draft_report: 'রিপোর্টের তথ্য তৈরি হচ্ছে',
    get_platform_kpis: 'প্ল্যাটফর্ম KPI লোড হচ্ছে',
    get_kyc_queue: 'KYC কিউ লোড হচ্ছে',
    get_payment_queue: 'পেমেন্ট কিউ লোড হচ্ছে',
    get_lead_funnel: 'লিড ফানেল লোড হচ্ছে',
    financial_analysis: 'বিশ্লেষণ চলছে',
    confirm_action: 'নিশ্চিত করা হচ্ছে',
    show_link: 'পেজ খোলা হচ্ছে',
    end_conversation: 'শেষ করা হচ্ছে',
  };
  return (lang === 'bn' ? bn : en)[name] ?? name;
}

export interface ToolResult {
  content: string;
  isError?: boolean;
  /** Side-effect flags the UI may react to. */
  leadCreated?: boolean;
}

/** Execute a tool in the browser. Always resolves; errors are returned as content. */
export async function runTool(name: string, input: Record<string, unknown>, ctx: ToolRunContext): Promise<ToolResult> {
  const allowed = new Set(toolsFor(ctx.context, 'chat').map((t) => t.name).concat(toolsFor(ctx.context, 'voice').map((t) => t.name)));
  if (!allowed.has(name)) return { content: JSON.stringify({ error: `Tool ${name} is not available in the ${ctx.context} context.` }), isError: true };
  if (isUiTool(name)) {
    const r = ctx.onUiTool?.(name, input);
    return r ?? { content: JSON.stringify({ ok: true, note: 'Acknowledged (no interface attached).' }) };
  }
  try {
    const out = await execute(name, input, ctx);
    return typeof out === 'string' ? { content: out } : { content: JSON.stringify(out.value), leadCreated: out.leadCreated };
  } catch (e) {
    return { content: JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), isError: true };
  }
}

type Exec = string | { value: unknown; leadCreated?: boolean };

async function execute(name: string, input: Record<string, unknown>, ctx: ToolRunContext): Promise<Exec> {
  const str = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim() : '');
  const int = (k: string, d: number, max: number) => {
    const n = Number(input[k]);
    return Number.isFinite(n) && n > 0 ? Math.min(max, Math.round(n)) : d;
  };
  switch (name) {
    case 'get_property': {
      const p = findProperty(str('slugOrId'));
      return { value: p ?? { error: 'No listing matched. Ask the user which property they mean.' } };
    }
    case 'get_price_history': {
      const p = findProperty(str('propertyId'));
      if (!p) return { value: { error: 'Unknown property' } };
      const series = downsample(priceHistory(p.id, int('days', 90, 730)), 40);
      return { value: { property: p.name, propertyId: p.id, currency: 'BDT', points: series, note: 'Historical published prices; not a guarantee of future value.' } };
    }
    case 'explain_rule':
      return { value: explainRule(str('topic')) };
    case 'create_lead': {
      if (ctx.context === 'admin') return { value: { error: 'Leads are created from the public or investor assistant.' } };
      const transcript = ctx.transcript?.() ?? '';
      const res = createLead({
        name: str('name'),
        phone: str('phone'),
        email: str('email') || undefined,
        interest: (['shares', 'whole_unit', 'both'] as const).find((i) => i === str('interest')),
        propertyId: str('propertyId') || undefined,
        note: str('note') || undefined,
        source: ctx.leadSource ?? 'chatbot',
        transcript: transcript ? `[${ctx.leadSource ?? 'chatbot'} ${new Date().toISOString()}]\n${transcript}` : undefined,
        lang: ctx.lang,
      });
      if (!res.ok) return { value: { ok: false, error: res.error, hint: 'Ask the user to correct the detail and try once more.' } };
      return { value: { ok: true, leadId: res.leadId, message: `Call-back request saved for ${res.name}. A team member will call within one working day.` }, leadCreated: true };
    }
    case 'get_portfolio': {
      if (!ctx.userId) return { value: { error: 'No signed-in user. Ask them to sign in to see portfolio details.' } };
      const p = portfolioSummary(ctx.userId);
      if (!p) return { value: { error: 'Portfolio not available.' } };
      const includeSeries = input.includeSeries === true;
      return { value: { ...p, currency: 'BDT', valueSeries: includeSeries ? downsample(portfolioValueSeries(ctx.userId, 90), 40) : undefined } };
    }
    case 'draft_report': {
      const kind = str('kind') as ReportKind;
      const kinds: ReportKind[] = ['portfolio_statement', 'tax_summary', 'trade_history', 'appreciation', 'owner_statement', 'admin_monthly'];
      if (!kinds.includes(kind)) return { value: { error: 'Unknown report kind' } };
      if (kind === 'admin_monthly' && ctx.context !== 'admin') return { value: { error: 'admin_monthly is only available in the management console.' } };
      if (kind !== 'admin_monthly' && !ctx.userId) return { value: { error: 'Sign in to draft personal reports.' } };
      const from = isoDate(str('periodFrom'), -90);
      const to = isoDate(str('periodTo'), 0);
      return { value: draftReport(kind, kind === 'admin_monthly' ? undefined : ctx.userId, from, to) };
    }
    case 'get_platform_kpis':
      return { value: adminKpis() ?? { error: 'KPIs unavailable' } };
    case 'get_kyc_queue':
      return { value: kycQueue(int('limit', 25, 100)) };
    case 'get_payment_queue':
      return { value: paymentQueue(int('limit', 25, 100)) };
    case 'get_lead_funnel':
      return { value: leadFunnel() ?? { error: 'Funnel unavailable' } };
    case 'financial_analysis': {
      const pid = str('propertyId');
      const p = pid ? findProperty(pid) : undefined;
      if (pid && !p) return { value: { error: 'Unknown property' } };
      return { value: financialAnalysis(p?.id, int('days', 180, 730)) };
    }
    default:
      return { value: { error: `Unknown tool ${name}` } };
  }
}

function isoDate(s: string, offsetDays: number): string {
  const d = s && !Number.isNaN(Date.parse(s)) ? new Date(s) : new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString();
}

export function explainRule(topic: string): unknown {
  const r = shareRules();
  const a = affiliateRules();
  const st = settings();
  switch (topic) {
    case 'maturity':
      return {
        topic,
        maturityMonths: r.maturityMonths,
        minHoldDays: r.minHoldDays,
        text: `Shares mature ${r.maturityMonths} months after purchase. For the first ${r.minHoldDays} days a lot is locked (no sale except a hardship request approved by management). After maturity a lot can be sold back in any buy-back window with no penalty.`,
        version: r.version,
        effectiveFrom: r.effectiveFrom,
      };
    case 'penalty':
      return {
        topic,
        tiers: r.penaltyTiers,
        text: `Selling back before maturity carries an early-exit penalty on the sale value: ${r.penaltyTiers.map((t) => `${t.penaltyPct}% between day ${t.fromDay} and day ${t.toDay}`).join('; ')}. No penalty after maturity. The penalty is deducted from the buy-back proceeds and shown in the order preview before confirmation.`,
      };
    case 'buyback_window': {
      const w = buyBackWindowInfo();
      return {
        topic,
        windows: r.buyBackWindows,
        isOpenNow: w.open,
        nextOrCurrent: w,
        coolOffHours: r.coolOffHours,
        text: `Management accepts sell-back requests only in the published windows (${r.buyBackWindows.map((bw) => `month ${bw.month}, days ${bw.days[0]}-${bw.days[1]}`).join(' and ')}). ${w.open ? `A window is open now: ${w.label}.` : `The next window is ${w.label}.`} Requests are approved by management and paid to the registered payout account. A pending buy order can be cancelled within ${r.coolOffHours} hours.`,
      };
    }
    case 'affiliate':
      return {
        topic,
        rules: a,
        text: `Inviter bonus ${a.inviterBonusPct}% and invitee bonus ${a.inviteeBonusPct}% of the invitee's first purchase, capped at ৳${a.capPerReferral.toLocaleString('en-IN')} per referral. ${a.requiresKycApproved ? 'The invitee must pass KYC first.' : ''} Tiers: ${a.tiers.map((t) => `${t.name} (${t.minReferrals}+ referrals, x${t.bonusMultiplier})`).join(', ')}. Bonuses are clawed back if the invitee exits within ${a.clawbackOnEarlyExitDays} days. Payouts are requested from the Affiliate page and paid in batches.`,
      };
    case 'kyc':
      return {
        topic,
        steps: ['Mobile OTP and email', 'NID front/back (passport for NRB/international)', 'Selfie liveness', 'Address (division, district, upazila)', 'Occupation, income band, source of funds, optional TIN', 'Nominee (name, relation, NID, share %)', 'Payout account (bank or mobile money)', 'Risk questionnaire and e-signature'],
        statuses: ['draft', 'submitted', 'under_review', 'needs_changes', 'approved', 'rejected'],
        text: 'KYC level 1 is mobile + NID; level 2 is the full set and is required before trading. The compliance team reviews within 1-2 working days and may request changes. No trading until approved.',
      };
    case 'fees':
      return { topic, orderFeePct: st.orderFeePct, purchaseFees: st.purchaseFees, makerCheckerThreshold: st.makerCheckerThreshold, text: `Buy orders carry a ${st.orderFeePct}% platform fee. Whole-unit purchases attract stamp duty ${st.purchaseFees.stampDutyPct}%, registration ${st.purchaseFees.registrationFeePct}%, local government tax ${st.purchaseFees.localGovtTaxPct}%, RAJUK transfer ${st.purchaseFees.rajukTransferPct}% where applicable and VAT ${st.purchaseFees.vatPct}% (indicative, confirmed by the legal team).` };
    case 'payments':
      return { topic, text: 'Mobile money (bKash, Nagad, Rocket, Upay), card / net banking via gateway, bank transfer (BEFTN, NPSB, RTGS), deposit slip upload, pay order, or cash at the sales office. Every payment is verified by a team member before shares are allotted; large payments need two verifiers.', cashReportThreshold: st.cashReportThreshold };
    default:
      return { error: 'Unknown topic. Use maturity, penalty, buyback_window, affiliate, kyc, fees or payments.' };
  }
}
