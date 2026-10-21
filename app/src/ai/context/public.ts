// Public context pack: presentation facts, how fractional investing works,
// current share rules, payment methods, KYC steps and FAQ. Pure text built from
// the live data layer so rule changes made in the admin console flow through.

import type { Lang } from '@/data/types';
import { allProperties, affiliateRules, buyBackWindowInfo, paymentMethods, settings, shareRules, type PropertyFacts } from '../dataBridge';

const BDT = (n: number) => `৳${Math.round(n).toLocaleString('en-IN')}`;

export function presentationFacts(): string {
  return [
    'ABOUT LAKESIDE PAVILION',
    '- Mixed-use lakeside development in Purbachal New Town, Dhaka, Bangladesh (approx. 25 min to Hazrat Shahjalal International Airport, 30 min to Gulshan 2, 5 min to the Purbachal 300 ft expressway).',
    '- Twin 16-storey towers above a five-level retail podium (podium footprint about 250 x 420 ft). Tower A: hotel suites, 18 lake-facing suites per floor (up to 288 keys, each about 20 x 20 ft). Tower B: serviced apartments (studio to two-bed) for long-stay corporate and non-resident Bangladeshi (NRB) guests.',
    '- Podium: five retail levels with a lake promenade, banks, pharmacy, lifestyle brands, restaurant and cafe, conference suite; 8 + 4 lifts and 4 x 4 escalators; two basement levels (B1, B2) for parking.',
    '- Amenities: rooftop pools, sky-bridge garden between the towers, fitness club, co-working lounge, kids zone, concierge, 24/7 security, landscaped lakefront.',
    '- Construction is phased: approvals and soil test, piling, excavation and retaining walls, basements, podium and transfer slab, tower floors, building services and lifts, facade, interior fit-out, external works and handover. Progress per property is published on each listing page.',
    '- The platform is operated by the Lakeside Pavilion management company, which sells shares in each managed asset and buys them back at a published price. Investors can also buy whole units (permanent purchase) with a guided Bangladesh paperwork tracker.',
  ].join('\n');
}

export function propertyTable(props: PropertyFacts[]): string {
  if (props.length === 0) return 'LISTINGS: (loading - ask the user to try again in a moment)';
  const lines = props.map(
    (p) =>
      `- ${p.name} (${p.type}, ${p.status.replace('_', ' ')}; path ${p.path}): sell price ${BDT(p.sharePrice)}/share, buy-back ${BDT(p.buyBackPrice)}/share, minimum ${p.minShares} share(s) = ${BDT(p.minInvestment)}, max ${p.maxSharesPerInvestor.toLocaleString('en-IN')} shares per investor, ${p.sharesAvailable.toLocaleString('en-IN')} of ${p.totalShares.toLocaleString('en-IN')} shares available (${p.soldPct}% sold), construction ${p.progressPct}%, valuation ${BDT(p.valuation)} (${p.valuationDate.slice(0, 10)}), ${p.areaSqft.toLocaleString('en-IN')} sq ft${p.floors ? `, ${p.floors}` : ''}${p.tradingFrozen ? ', TRADING CURRENTLY FROZEN' : ''}. ${p.headline} Amenities: ${p.amenities.join(', ')}.`,
  );
  const minOverall = props.reduce((m, p) => Math.min(m, p.minInvestment), Infinity);
  const cheapest = props.filter((p) => p.minInvestment === minOverall).map((p) => p.name);
  return ['LISTINGS (live figures)', ...lines, `- Lowest entry today: ${BDT(minOverall)} (${cheapest.join(' / ')}). Each listing has its own minimum; quote the listing-specific minimum when asked about one property.`].join('\n');
}

export function howItWorks(): string {
  const r = shareRules();
  const a = affiliateRules();
  const st = settings();
  const w = buyBackWindowInfo();
  const tiers = r.penaltyTiers.map((t) => `day ${t.fromDay}-${t.toDay}: ${t.penaltyPct}% of sale value`).join('; ');
  const windows = r.buyBackWindows.map((bw) => `${monthName(bw.month)} ${bw.days[0]}-${bw.days[1]}`).join(' and ');
  return [
    'HOW FRACTIONAL INVESTING WORKS HERE',
    `- Each property is divided into shares. Investors buy shares from management at the published sell price and can sell them back to management only (no peer-to-peer market) at the published buy-back price. The gap between the two is the spread.`,
    `- Share rules (version ${r.version}, effective ${r.effectiveFrom.slice(0, 10)}): maturity ${r.maturityMonths} months from purchase; minimum hold ${r.minHoldDays} days (no sale before that except hardship approval by management); early-exit penalty before maturity: ${tiers}; after maturity no penalty. Buy-back requests are accepted in two windows a year: ${windows}. ${w.open ? `A buy-back window is OPEN now (${w.label}).` : `Next buy-back window: ${w.label}.`} Orders can be cancelled within ${r.coolOffHours} hours (cool-off) while still pending payment. No investor may hold more than ${r.maxSharesPerInvestorPct}% of a property.`,
    `- Order fee: ${st.orderFeePct}% of the buy subtotal. Payments at or above ${BDT(st.makerCheckerThreshold)} need a second verifier (maker-checker). Every payment shows "Awaiting human verification" until a team member verifies it; shares are allotted after verification.`,
    `- Order states: Pending payment -> Verifying -> Confirmed (or Rejected / Cancelled). Sell-back: request in a window -> management approval -> payout to the registered payout account.`,
    `- Price history is published per property. Management reviews prices periodically; the sell and buy-back prices can move down as well as up. Projections shown in calculators are illustrative only.`,
    `- Whole units: a permanent purchase follows the Bangladesh conveyancing steps (booking, allotment, instalments, deed drafting, stamp duty ${st.purchaseFees.stampDutyPct}%, registration fee ${st.purchaseFees.registrationFeePct}%, local government tax ${st.purchaseFees.localGovtTaxPct}%, RAJUK transfer ${st.purchaseFees.rajukTransferPct}% where applicable, VAT ${st.purchaseFees.vatPct}% indicative, mutation and handover). Fee rates are indicative and confirmed by the legal team.`,
    `- Referral programme: inviter earns ${a.inviterBonusPct}% and invitee ${a.inviteeBonusPct}% of the invitee's first purchase (cap ${BDT(a.capPerReferral)} per referral), paid after the invitee's KYC is approved${a.requiresKycApproved ? '' : ' (KYC not required)'}; tiers ${a.tiers.map((t) => `${t.name} from ${t.minReferrals} referrals x${t.bonusMultiplier}`).join(', ')}; clawback if the invitee exits within ${a.clawbackOnEarlyExitDays} days.`,
    `- Reports: portfolio statement, tax summary, trade history and appreciation report as PDF/CSV, delivered by email with an SMS alert.`,
    `- Leaderboard shows names and photos only, never amounts. Community has property channels, notice board, polls and a yearly investor-representative election.`,
  ].join('\n');
}

export function paymentsAndKyc(): string {
  const methods = paymentMethods();
  const st = settings();
  return [
    'PAYMENT METHODS',
    methods.length
      ? methods.map((m) => `- ${m.label} (${m.labelBn}) - ${m.group}: ${m.hint}`).join('\n')
      : '- bKash, Nagad, Rocket, Upay (mobile money); card and net banking via gateway; bank transfer (BEFTN / NPSB / RTGS); deposit slip upload; pay order; cash at the sales office.',
    `- Cash payments at or above ${BDT(st.cashReportThreshold)} are flagged for regulatory reporting.`,
    '',
    'REGISTRATION AND KYC STEPS',
    '1. Mobile number + OTP, then email.',
    '2. Identity: NID front and back (passport for international / NRB applicants).',
    '3. Selfie liveness check.',
    '4. Address: division, district, upazila, postcode.',
    '5. Occupation, income band, source of funds; TIN optional.',
    '6. Nominee: name, relation, NID, share percentage.',
    '7. Payout account: bank or mobile money (bKash/Nagad/Rocket/Upay) for buy-backs and bonuses.',
    '8. Risk questionnaire and e-signature of terms.',
    'Status flow: Submitted -> Under review -> Approved / Needs changes / Rejected. KYC level 1 (mobile + NID) allows browsing and small orders; level 2 (full) is required to trade. No trading until the management team approves the account.',
    '',
    'CONTACT',
    `- Phone ${st.contact.phone}, WhatsApp ${st.contact.whatsapp}, email ${st.contact.email}. Sales lounge: ${st.contact.officeAddress}. Office hours Saturday-Thursday 10:00-19:00 (Dhaka time).`,
  ].join('\n');
}

export function faq(): string {
  const r = shareRules();
  return [
    'FAQ (use these answers)',
    `Q: What is the minimum investment? A: It depends on the listing: each property has a minimum number of shares at its current sell price (see LISTINGS). Quote the lowest entry today and the specific listing's minimum.`,
    `Q: When can I sell? A: Shares mature after ${r.maturityMonths} months. You cannot sell in the first ${r.minHoldDays} days (except approved hardship cases). Between day ${r.minHoldDays} and maturity you can sell back during a buy-back window with an early-exit penalty (${r.penaltyTiers.map((t) => `${t.penaltyPct}% for days ${t.fromDay}-${t.toDay}`).join(', ')}). After maturity you can sell back in any window with no penalty. Buy-back windows: ${r.buyBackWindows.map((w) => `${monthName(w.month)} ${w.days[0]}-${w.days[1]}`).join(' and ')}.`,
    'Q: Who buys my shares? A: Management only, at the published buy-back price. There is no secondary market between investors.',
    'Q: Is the return guaranteed? A: No. Prices are set by management and reviewed periodically; they can fall as well as rise. Any projection is illustrative.',
    'Q: How do I pay? A: Mobile money (bKash, Nagad, Rocket, Upay), card or net banking, bank transfer, or offline (deposit slip, pay order, cash at office). Every payment is verified by a person before shares are allotted.',
    'Q: Can NRBs invest? A: Yes, with a passport and the same KYC steps; USD figures are shown for convenience at the platform rate, settlement is in BDT.',
    'Q: Can I invest for my child? A: Accounts are for adults; you can name a child as nominee with a share percentage (nominee details are collected during KYC).',
    'Q: What documents can I see? A: Each listing publishes a brochure, floor plans, approvals, valuation and legal documents in its Documents tab.',
    'Q: Can I buy a whole unit? A: Yes, through Buy a unit; the paperwork tracker walks through booking, instalments, deed, registration and handover with the fees shown.',
    'Q: How do I get a call-back? A: Share your name and phone number here, or use the Contact page; a team member will call you.',
  ].join('\n');
}

export function buildPublicPack(lang: Lang): string {
  const props = allProperties();
  return [
    `DATE: ${new Date().toISOString().slice(0, 10)} (Asia/Dhaka). UI language: ${lang === 'bn' ? 'Bangla' : 'English'}.`,
    presentationFacts(),
    '',
    propertyTable(props),
    '',
    howItWorks(),
    '',
    paymentsAndKyc(),
    '',
    faq(),
  ].join('\n');
}

function monthName(m: number): string {
  return new Date(Date.UTC(2026, m - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
}
