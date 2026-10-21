// Build check (not a test suite). Run from app/: `node src/data/__check.ts`
// (Node 22.6+ strips types) or `npx tsx src/data/__check.ts`.
// Seeds in memory, prints counts and size, then exercises the full investor flow.

import { seedState, stateCounts, DEMO_IDS } from './seed.ts';
import { useStore, getState } from './store.ts';
import { selectPortfolio, selectAdminKpis, selectLeaderboard, selectLotViews, selectLeadFunnel, selectNotifications, selectUnits, selectDocuments, selectPendingActions, selectSettings, selectPortalCounts, selectAdminCounts, selectUnreadNotices } from './selectors.ts';
import * as paperwork from './actions/paperwork.ts';
import * as purchases from './actions/purchases.ts';
import * as community from './actions/community.ts';
import { lotStateOn, penaltyForSale, isBuyBackWindowOpen, nextBuyBackWindow, affiliateBonus, needsChecker } from './rules.ts';
import { money } from './format.ts';
import * as auth from './actions/auth.ts';
import * as kyc from './actions/kyc.ts';
import * as orders from './actions/orders.ts';
import * as payments from './actions/payments.ts';
import * as trading from './actions/trading.ts';
import * as reports from './actions/reports.ts';
import * as leads from './actions/leads.ts';
import * as affiliate from './actions/affiliate.ts';
import { selectReferralTree } from './selectors.ts';
import { step as engineStep } from './engine.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok   ${msg}`);
}
function unwrap<T>(r: { ok: true; data: T } | { ok: false; error: string; code: string }, label: string): T {
  if (!r.ok) throw new Error(`FAIL: ${label}: [${r.code}] ${r.error}`);
  return r.data;
}

// ---- seed ----
const t0 = performance.now();
const state = seedState();
const seedMs = performance.now() - t0;
const json = JSON.stringify(state);
console.log(`seed: ${seedMs.toFixed(0)} ms, ${(json.length / 1048576).toFixed(2)} MB serialized`);
console.log(stateCounts(state));
assert(seedMs < 1000, 'seed under 1 s');
assert(json.length < 7 * 1048576, 'serialized under 7 MB');
useStore.getState().replaceState(state, 'boot');

// ---- demo users & selectors ----
const rahim = selectPortfolio(getState(), DEMO_IDS.investor);
assert(rahim.byProperty.length === 3, `u-rahim holds 3 properties (value ${money(rahim.value)}, invested ${money(rahim.invested)})`);
assert(rahim.counts.free >= 1 && rahim.counts.penalty >= 1 && rahim.counts.locked >= 1, `u-rahim lots: free ${rahim.counts.free}, penalty ${rahim.counts.penalty}, locked ${rahim.counts.locked}`);
assert(rahim.pendingOrders.length >= 1, 'u-rahim has a pending order');
assert(getState().users[DEMO_IDS.owner].role === 'owner' && Object.values(getState().ownedUnits).some((u) => u.userId === DEMO_IDS.owner), 'u-nasrin is an owner with a unit');
assert(getState().staff[DEMO_IDS.superAdmin]?.adminRole === 'super_admin', 'a-super is super_admin');
const kpis = selectAdminKpis(getState());
console.log(`KPIs: AUM ${money(kpis.aum, 'BDT', 'en', { short: true })}, investors ${kpis.investors}, pending KYC ${kpis.pendingKyc}, pending payments ${kpis.pendingPayments}, alerts ${kpis.alerts.length}`);
assert(kpis.pendingPayments >= 25 && kpis.pendingKyc >= 50, 'admin queues populated');
const lb = selectLeaderboard(getState(), 10);
assert(lb.length === 10 && !('value' in lb[0]), 'leaderboard top 10 without amounts');
console.log(`funnel:`, selectLeadFunnel(getState()).byStage);
console.log(`buy-back window open now: ${!!isBuyBackWindowOpen()}, next: ${nextBuyBackWindow().label}`);
assert(affiliateBonus(100_000).inviter === 2_000 && affiliateBonus(1_000_000).inviter === 10_000, 'affiliate bonus 2% capped at ৳10,000');
assert(needsChecker(500_000) && !needsChecker(499_999), 'maker-checker threshold ৳500,000');

// ---- full flow ----
const A_COMP = DEMO_IDS.compliance;
const A_FIN = DEMO_IDS.finance;
const A_FIN2 = DEMO_IDS.financeChecker;

const user = unwrap(auth.register({ name: 'Check Investor', phone: '+8801999000111', email: 'check.investor@example.com', referralCode: 'RAHIM2026' }), 'register');
assert(user.registrationStatus === 'pending' && user.referredBy === DEMO_IDS.investor, 'registered (pending, referred by u-rahim)');
const otp = unwrap(auth.requestOtp(user.phone), 'requestOtp');
unwrap(auth.loginByPhone(user.phone, otp.devCode), 'loginByPhone');

unwrap(kyc.saveKycStep(user.id, { idNumber: '1234567890', dateOfBirth: '1990-05-01T00:00:00.000Z', address: { line1: 'House 1, Road 2', division: 'Dhaka', district: 'Dhaka', upazila: 'Gulshan', country: 'BD' }, occupation: 'Engineer', incomeBand: '100-250k', sourceOfFunds: 'Salary', nominee: { name: 'Nominee One', relation: 'Spouse', nid: '9876543210', sharePct: 100 }, payout: { type: 'bkash', accountName: 'Check Investor', accountNumber: '01999000111' }, riskScore: 5, termsSignedAt: new Date().toISOString() }), 'saveKycStep');
unwrap(kyc.addKycDocument(user.id, { kind: 'nid_front', fileName: 'f.jpg' }), 'doc nid_front');
unwrap(kyc.addKycDocument(user.id, { kind: 'nid_back', fileName: 'b.jpg' }), 'doc nid_back');
unwrap(kyc.addKycDocument(user.id, { kind: 'selfie', fileName: 's.jpg' }), 'doc selfie');
const submitted = unwrap(kyc.submitKyc(user.id), 'submitKyc');
assert(submitted.status === 'submitted' && submitted.level === 2, 'KYC submitted at level 2');
const blocked = orders.addToCart(user.id, 'p-suites-a', 5);
assert(!blocked.ok && blocked.code === 'KYC_REQUIRED', 'cannot buy before approval');
const approved = unwrap(kyc.reviewKyc(A_COMP, user.id, { decision: 'approve' }), 'admin approve KYC');
assert(approved.kyc.status === 'approved' && approved.registrationStatus === 'approved', 'KYC approved + registration approved');

unwrap(orders.addToCart(user.id, 'p-suites-a', 4), 'cart +4 suites');
unwrap(orders.addToCart(user.id, 'p-dining', 10), 'cart +10 dining');
const { order } = unwrap(orders.checkout(user.id), 'checkout');
assert(order.status === 'pending_payment' && order.lines.length === 2, `order pending_payment total ${money(order.total)}`);
const bk = unwrap(payments.submitPayment(user.id, order.id, { method: 'bkash', reference: 'BK' + Date.now() }), 'pay by bkash');
assert(bk.order.status === 'verifying' && bk.payment.status === 'awaiting_verification', 'order verifying, payment awaiting');
const v1 = unwrap(payments.verifyPayment(A_FIN, bk.payment.id), 'admin verify bkash');
assert(!v1.awaitingChecker && v1.order?.status === 'confirmed', 'order confirmed below threshold');
const lots1 = selectLotViews(getState(), user.id);
assert(lots1.length === 2 && lots1.every((l) => l.state === 'locked' && l.info.daysToMaturity > 300), `2 lots created, locked, mature in ${lots1[0].info.daysToMaturity} days`);

// second order by deposit slip, above maker-checker threshold
unwrap(orders.addToCart(user.id, 'p-apartments-b', 60), 'cart +60 apartments');
const { order: order2 } = unwrap(orders.checkout(user.id), 'checkout 2');
assert(order2.total >= 500_000, `order 2 total ${money(order2.total)} above threshold`);
const slip = unwrap(payments.submitPayment(user.id, order2.id, { method: 'deposit_slip', slipDataUrl: 'data:image/jpeg;base64,/9j/4AAQ' }), 'pay by deposit slip');
const maker = unwrap(payments.verifyPayment(A_FIN, slip.payment.id), 'maker verify');
assert(maker.awaitingChecker, 'awaiting checker');
const same = payments.verifyPayment(A_FIN, slip.payment.id);
assert(!same.ok && same.code === 'SAME_ACTOR', 'same admin cannot check');
const checker = unwrap(payments.verifyPayment(A_FIN2, slip.payment.id), 'checker verify');
assert(checker.order?.status === 'confirmed' && checker.payment.checkedBy === A_FIN2, 'maker-checker confirmed');

// referral qualified for rahim
const ref = Object.values(getState().referrals).find((r) => r.inviteeId === user.id);
assert(ref?.status === 'qualified' && (ref.bonusInviter ?? 0) > 0, `referral qualified, inviter bonus ${money(ref?.bonusInviter ?? 0)}`);

// sell-back penalties on rahim's lots
const rahimLots = selectLotViews(getState(), DEMO_IDS.investor);
const free = rahimLots.find((l) => l.state === 'free')!;
const pen = rahimLots.find((l) => l.state === 'penalty' && l.penaltyPct === 5)!;
const pen25 = rahimLots.find((l) => l.state === 'penalty' && l.penaltyPct === 2.5)!;
assert(pen && pen25, `u-rahim has lots in both penalty bands (5% at ${pen.info.daysHeld}d, 2.5% at ${pen25.info.daysHeld}d)`);
const locked = rahimLots.find((l) => l.state === 'locked')!;
const pFree = trading.previewSellBack(getState(), free.lot.id)!;
const pPen = trading.previewSellBack(getState(), pen.lot.id)!;
const pLock = trading.previewSellBack(getState(), locked.lot.id)!;
assert(pFree.penaltyPct === 0 && pFree.allowed, `matured lot: 0% penalty, net ${money(pFree.net)}`);
assert(pPen.penaltyPct === 5 && pPen.penaltyAmount === Math.round(pPen.gross * 0.05), `120-day lot: 5% penalty = ${money(pPen.penaltyAmount)}`);
assert(!pLock.allowed && pLock.requiresHardship, `30-day lot locked (${lotStateOn(locked.lot).daysToUnlock} days to unlock)`);
assert(penaltyForSale({ purchasedAt: new Date(Date.now() - 200 * 86400000).toISOString(), maturesAt: new Date(Date.now() + 165 * 86400000).toISOString(), unitPrice: 100, shares: 10 }, 110).penaltyPct === 2.5, '200-day lot: 2.5% penalty');
const sb = unwrap(trading.requestSellBack(DEMO_IDS.investor, pen.lot.id, { shares: 10 }), 'request sell-back 10 shares (penalty band)');
assert(sb.order.penalties === sb.preview.penaltyAmount && getState().lots[sb.order.lines[0].lotId!].status === 'pending_sale', 'sell order pending with penalty, lot split');
const sold = unwrap(trading.approveSellBack(A_FIN, sb.order.id), 'admin approve sell-back');
assert(sold.status === 'confirmed' && getState().lots[sb.order.lines[0].lotId!].status === 'sold', 'lot sold');

// report + notifications
const rep = unwrap(reports.generateReport({ userId: user.id, kind: 'portfolio_statement', format: 'pdf' }), 'generate portfolio statement');
assert(rep.data.rows.length === 3 && rep.csv.includes('Property') && rep.html.includes('<table'), `report has ${rep.data.rows.length} rows, CSV + HTML`);
const logs = selectNotifications(getState(), user.id);
const emailLog = logs.find((l) => l.templateKey === 'report_ready' && l.channel === 'email');
const smsLog = logs.find((l) => l.templateKey === 'report_ready' && l.channel === 'sms');
assert(emailLog && smsLog, `notification log has email + sms for report_ready (${logs.length} entries total)`);
assert(/check your email/i.test(smsLog!.body) && !/৳/.test(smsLog!.body), `sms says only: "${smsLog!.body}"`);
assert(logs.some((l) => l.templateKey === 'order_confirmed' && l.channel === 'email'), 'order_confirmed email logged');
const adminRep = unwrap(reports.generateReport({ kind: 'admin_monthly', actorId: DEMO_IDS.superAdmin }), 'admin monthly report');
assert(adminRep.data.rows.length === 6, 'admin report covers 6 properties');

// engine steps
let produced = 0;
for (let i = 0; i < 25; i++) if (engineStep()) produced++;
assert(produced > 10, `engine produced ${produced}/25 events`);
assert(getState().audit.some((a) => a.action === 'payment.verify.checker'), `audit log has ${getState().audit.length} entries incl. maker-checker`);

// ---- reconciliation additions: units, settings, documents, e-sign, notices, counts ----
const nasrin = getState().purchases['pp-nasrin'];
assert(nasrin.installments.every((i) => !i.paidAt || new Date(i.dueAt).getTime() <= Date.now()), 'no paid instalment is future-dated (pp-nasrin)');
assert(Object.values(getState().purchases).every((pp) => pp.installments.every((i) => !i.paidAt || new Date(i.dueAt).getTime() <= Date.now())), 'no paid instalment is future-dated (all purchases)');
const units = selectUnits(getState());
assert(units.length >= 20 && units.some((u) => u.status === 'available') && units.some((u) => u.status === 'sold'), `units inventory: ${units.length} units (${units.filter((u) => u.status === 'available').length} available)`);
assert(units.filter((u) => u.purchaseId).every((u) => getState().purchases[u.purchaseId!]), 'every booked/sold unit points at a purchase');
const s2 = selectSettings(getState());
assert(s2.paymentChannels.bkash.number && s2.paymentChannels.bank.routingNumber && s2.office.hours.open && s2.paymentChannels.etaHours.bkash === 2, 'settings carry payment channels + office');
assert(getState().users[DEMO_IDS.investor].kyc.nominees?.length === 1 && getState().users[DEMO_IDS.investor].kyc.riskAnswers?.length === 5, 'seed mirrors nominee -> nominees and riskAnswers');
const draftUser = Object.values(getState().users).find((u) => u.kyc.status === 'draft')!;
const savedKyc = unwrap(kyc.saveKycStep(draftUser.id, { nominees: [{ name: 'N One', relation: 'Spouse', nid: '1111111111', sharePct: 60 }, { name: 'N Two', relation: 'Son', nid: '2222222222', sharePct: 40 }], riskAnswers: [1, 2, 3, 4, 2] }), 'saveKycStep accepts nominees + riskAnswers');
assert(savedKyc.nominees?.length === 2 && savedKyc.nominee?.name === 'N One' && savedKyc.riskAnswers?.length === 5, 'nominees stored, nominee mirrors nominees[0]');
const bad = kyc.saveKycStep(draftUser.id, { nominees: [{ name: 'X', relation: 'Spouse', nid: '1', sharePct: 50 }] });
assert(!bad.ok && bad.code === 'NOMINEE_SHARE', 'nominee shares must total 100');
const docsN = selectDocuments(getState(), DEMO_IDS.owner);
assert(docsN.some((d) => d.source === 'property') && docsN.some((d) => d.source === 'purchase_upload') && docsN.some((d) => d.source === 'owner_unit'), `owner documents: ${docsN.length} rows incl. property, uploads, deed/handover`);
const buyerPp = Object.values(getState().purchases).find((pp) => pp.steps.some((st) => st.status === 'awaiting_buyer' && [5, 7, 10].includes(st.order)) && pp.status !== 'cancelled');
if (buyerPp) {
  const st = buyerPp.steps.find((x) => x.status === 'awaiting_buyer')!;
  const buyer = getState().users[buyerPp.userId];
  const wrong = paperwork.signDocument({ userId: buyer.id, purchaseId: buyerPp.id, stepId: st.id, typedName: 'Somebody Else' });
  assert(!wrong.ok && wrong.code === 'NAME_MISMATCH', 'e-sign rejects a mismatching typed name');
  const docBefore = selectDocuments(getState(), buyer.id).find((d) => d.stepId === st.id && d.status === 'awaiting_signature');
  const sig = unwrap(paperwork.signDocument({ userId: buyer.id, purchaseId: buyerPp.id, stepId: st.id, typedName: buyer.name, documentId: docBefore?.id, title: docBefore?.title }), 'paperwork.signDocument');
  assert(sig.note === 'e-signature' && sig.kind === 'other' && sig.signedBy === buyer.id, 'signature record stored in step uploads');
  const after = getState().purchases[buyerPp.id].steps.find((x) => x.id === st.id)!;
  assert(after.uploads.some((u) => u.id === sig.id) && after.status === 'awaiting_admin', 'step moved to awaiting_admin with the signature upload');
  assert(getState().audit[0]?.action === 'paperwork.sign', 'audit entry written for e-sign');
  if (docBefore) assert(selectDocuments(getState(), buyer.id).find((d) => d.id === docBefore.id)?.status === 'signed', 'document now reads as signed');
}
const available = units.find((u) => u.status === 'available' && u.propertyId === 'p-suites-a')!;
const booked = unwrap(purchases.bookUnit(user.id, { propertyId: 'p-suites-a', unitId: available.id, installments: 4 }), 'bookUnit by unitId');
assert(booked.purchase.unitLabel === available.label && getState().units?.[available.id]?.status === 'booked' && getState().units?.[available.id]?.purchaseId === booked.purchase.id, 'unit marked booked by purchase');
const dup = purchases.bookUnit(user.id, { propertyId: 'p-suites-a', unitId: available.id });
assert(!dup.ok && dup.code === 'UNAVAILABLE', 'booked unit cannot be booked twice');
const noticeIds = Object.keys(getState().notices).slice(0, 2);
const unreadBefore = selectUnreadNotices(getState(), DEMO_IDS.owner).length;
unwrap(community.markNoticeRead(DEMO_IDS.owner, noticeIds), 'markNoticeRead');
assert(selectUnreadNotices(getState(), DEMO_IDS.owner).length <= unreadBefore - 1 && getState().users[DEMO_IDS.owner].readNoticeIds?.length === noticeIds.length, 'readNoticeIds persisted');
const repLog = selectNotifications(getState(), user.id).find((l) => l.templateKey === 'report_ready');
assert(repLog?.reportId === rep.report.id, 'report_ready logs carry reportId');
const pc = selectPortalCounts(getState(), DEMO_IDS.investor);
const ac = selectAdminCounts(getState());
console.log('portal counts', pc, 'admin counts', ac);
assert(pc.notifications >= 0 && ac.kyc >= 50 && ac.payments >= 25, 'shell counts computed');
assert(selectPendingActions(getState(), DEMO_IDS.owner).length >= 0, 'pending actions selector runs');

// ---- P5: landing lead import (de-duplicated by phone|createdAt) ----
const leadCountBefore = Object.keys(getState().leads).length;
const landing = [
  { name: 'Landing Visitor', phone: '01799000111', source: 'landing_form' as const, createdAt: '2026-10-19T03:00:00.000Z', utm: { source: 'facebook', campaign: 'launch' } },
  { name: 'Landing Visitor', phone: '01799000111', source: 'landing_form' as const, createdAt: '2026-10-19T03:00:00.000Z' }, // same key, skipped
  { name: 'X', phone: 'bad', source: 'voice' as const, createdAt: '2026-10-19T03:05:00.000Z' }, // invalid, recorded as skipped
];
const imp1 = unwrap(leads.importLeads(landing), 'leads.importLeads');
assert(imp1.imported === 1 && imp1.skipped === 1 && Object.keys(getState().leads).length === leadCountBefore + 1, 'one landing lead imported, duplicate and invalid skipped');
const imp2 = unwrap(leads.importLeads(landing), 'leads.importLeads again');
assert(imp2.imported === 0 && imp2.skipped === 0 && Object.keys(getState().importedLeads ?? {}).length === 2, 'second poll imports nothing (keys remembered)');
const imported = Object.values(getState().leads).find((l) => l.phone === '+8801799000111')!;
assert(imported.createdAt === '2026-10-19T03:00:00.000Z' && imported.utm?.source === 'facebook', 'imported lead keeps capture time and utm');
const regLead = unwrap(auth.register({ name: 'Landing Visitor', phone: '01799000111', email: 'landing.visitor@example.com', acquisition: { ref: getState().users[DEMO_IDS.investor].referralCode, utm: { source: 'facebook', medium: 'cpc' } } }), 'register with acquisition');
assert(regLead.referredBy === DEMO_IDS.investor && regLead.acquisition?.utm?.medium === 'cpc' && getState().leads[imported.id].stage === 'registered', 'acquisition ref → referredBy, utm stored, lead moved to registered');
const softRef = unwrap(auth.register({ name: 'Unknown Ref', phone: '01799000222', email: 'unknown.ref@example.com', acquisition: { ref: 'NOPE0000' } }), 'register with unknown ref does not fail');
assert(!softRef.referredBy && softRef.acquisition?.ref === 'NOPE0000', 'unknown landing ref is kept but not linked');

// ---- P5: affiliate clawback reverses the bonus in the ledger ----
const qualified = Object.values(getState().referrals).find((r) => r.status === 'qualified' && (r.bonusInviter ?? 0) > 0)!;
const treeBefore = selectReferralTree(getState(), qualified.inviterId);
const cb = unwrap(affiliate.clawbackReferral(DEMO_IDS.superAdmin, qualified.id, 'Invitee exited within the lock-in.'), 'affiliate.clawbackReferral');
const treeAfter = selectReferralTree(getState(), qualified.inviterId);
assert(cb.status === 'clawed_back' && cb.clawbackAmount === qualified.bonusInviter && treeAfter.earned === treeBefore.earned - (qualified.bonusInviter ?? 0) && treeAfter.clawedBack === treeBefore.clawedBack + (qualified.bonusInviter ?? 0), 'clawback marks the referral and reverses the inviter bonus');
assert(getState().audit[0]?.action === 'affiliate.clawback', 'audit entry written for clawback');
const twice = affiliate.clawbackReferral(DEMO_IDS.superAdmin, qualified.id, 'again');
assert(!twice.ok && twice.code === 'INVALID_STATE', 'clawback cannot run twice');
assert(Object.values(getState().audit).some((a) => a.action === 'pricing.set' && (a.before as { sell?: number } | undefined)?.sell !== undefined), 'seeded pricing.set audit entries carry before.sell');
const seededDoc = Object.values(getState().users).flatMap((u) => u.kyc.documents).find((d) => d.kind === 'nid_front');
assert(seededDoc?.dataUrl?.startsWith('/uploads/kyc/'), 'seeded KYC documents point at placeholder images');
assert(Object.values(getState().payments).some((p) => p.slipDataUrl?.startsWith('/uploads/slips/')), 'seeded slips point at placeholder images');

console.log(`\nfinal state: ${(JSON.stringify(getState()).length / 1048576).toFixed(2)} MB, version ${useStore.getState().version}`);
console.log('ALL CHECKS PASSED');
