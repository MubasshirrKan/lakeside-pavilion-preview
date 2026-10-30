// Deterministic seeded generator for the whole PlatformState.
// seedState() must stay fast (< 300 ms) and the JSON under ~6 MB.

import { createIdFactory } from '../lib/id.ts';
import { mulberry32, type Rng } from './rng.ts';
import { anonymiseName } from './format.ts';
import { deriveAllUnits } from './units.ts';
import { MANUAL_RECEIPTS } from './manualReceipts.ts';
import {
  DAY_MS,
  DEFAULT_AFFILIATE_RULES,
  DEFAULT_SETTINGS,
  DEFAULT_SHARE_RULES,
  addDays,
  affiliateBonus,
  maturityDate,
  orderFee,
} from './rules.ts';
import {
  BANKS,
  DIVISIONS,
  EMAIL_DOMAINS,
  FEMALE_FIRST,
  MALE_FIRST,
  MOBILE_PREFIXES,
  NRB_COUNTRIES,
  OCCUPATIONS,
  RELATIONS,
  SOURCES_OF_FUNDS,
  SURNAMES,
} from './seed-names.ts';
import {
  LEAD_BUDGETS,
  LEAD_INTERESTS,
  LOCATION,
  MILESTONE_PHOTOS,
  MILESTONE_TEMPLATE,
  NEWS_POOL,
  PAPERWORK_TEMPLATE,
  POST_LINES,
  PROPERTY_SPECS,
  REPLY_LINES,
  TEMPLATE_SPECS,
  TICKET_SUBJECTS,
  UTM_CAMPAIGNS,
  UTM_SOURCES,
  type PropertySpec,
} from './seed-content.ts';
import type {
  AdminRole,
  AuditEntry,
  Election,
  ID,
  ISODate,
  KycDocument,
  KycProfile,
  KycStatus,
  Lead,
  LeadSource,
  LeadStage,
  Lot,
  Milestone,
  Money,
  NewsItem,
  Notice,
  PaymentConfirmation,
  NotificationLog,
  Order,
  OwnedUnit,
  PaperworkStep,
  Payment,
  PaymentMethod,
  PayoutRequest,
  PermanentPurchase,
  PlatformState,
  Poll,
  Post,
  PricePoint,
  Property,
  PropertyDocument,
  Referral,
  Report,
  StepStatus,
  SupportTicket,
  Trade,
  User,
} from './types.ts';

export const SCHEMA_VERSION = 6;
export const DEFAULT_SEED = 20261019;

/** Well-known ids for demos, dev user switching and docs. */
export const DEMO_IDS = {
  investor: 'u-rahim',
  owner: 'u-nasrin',
  superAdmin: 'a-super',
  compliance: 'a-compliance',
  compliance2: 'a-compliance-2',
  finance: 'a-finance',
  financeChecker: 'a-finance-2',
  propertyManager: 'a-property',
  moderator: 'a-moderator',
  support: 'a-support',
} as const;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'bkash', 'nagad', 'rocket', 'upay', 'card', 'netbanking', 'bank_transfer', 'deposit_slip', 'pay_order', 'cash_office',
];

const METHOD_WEIGHTS: readonly (readonly [PaymentMethod, number])[] = [
  ['bkash', 30], ['nagad', 15], ['rocket', 5], ['upay', 3], ['card', 10], ['netbanking', 7],
  ['bank_transfer', 15], ['deposit_slip', 8], ['pay_order', 4], ['cash_office', 3],
];

export interface SeedOptions {
  seed?: number;
  /** Reference "now"; defaults to the current hour so maturity states move with the calendar. */
  now?: Date;
}

interface Ctx {
  rng: Rng;
  id: (prefix: string) => string;
  nowMs: number;
  nowIso: ISODate;
  ago: (days: number, jitterHours?: number) => ISODate;
  state: PlatformState;
  specs: Record<ID, PropertySpec>;
  staffIds: Record<AdminRole, ID[]>;
}

// ---------- helpers ----------

function floorToHour(d: Date): Date {
  const t = new Date(d.getTime());
  t.setMinutes(0, 0, 0);
  return t;
}

function round10(n: number): number {
  return Math.round(n / 10) * 10;
}

function makePhone(rng: Rng, used: Set<string>): string {
  for (;;) {
    const p = `+88${rng.pick(MOBILE_PREFIXES)}${rng.int(10_000_000, 99_999_999)}`;
    if (!used.has(p)) {
      used.add(p);
      return p;
    }
  }
}

function referralCodeFor(rng: Rng, name: string): string {
  const base = name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
  return `${base}${rng.int(1000, 9999)}`;
}

function txnRef(rng: Rng, method: PaymentMethod): string {
  const alnum = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
    let s = '';
    for (let i = 0; i < 10; i++) s += chars[rng.int(0, chars.length - 1)];
    return s;
  };
  switch (method) {
    case 'bkash':
    case 'nagad':
    case 'rocket':
    case 'upay':
      return alnum();
    case 'card':
    case 'netbanking':
      return `SSL${rng.int(100000000, 999999999)}`;
    case 'bank_transfer':
      return `BEFTN${rng.int(10000000, 99999999)}`;
    case 'deposit_slip':
      return `SLIP-${rng.int(100000, 999999)}`;
    case 'pay_order':
      return `PO-${rng.int(1000000, 9999999)}`;
    case 'cash_office':
      return `CR-${rng.int(10000, 99999)}`;
  }
}

function priceOn(ctx: Ctx, propertyId: ID, iso: ISODate): Money {
  const hist = ctx.state.priceHistory[propertyId];
  const t = new Date(iso).getTime();
  const first = hist[0];
  if (t >= new Date(first.date).getTime()) {
    // binary-ish scan (history is small)
    let p = first;
    for (const pt of hist) {
      if (new Date(pt.date).getTime() <= t) p = pt;
      else break;
    }
    return p.sell;
  }
  const spec = ctx.specs[propertyId];
  const daysBefore = (new Date(first.date).getTime() - t) / DAY_MS;
  const factor = Math.pow(1 + spec.annualAppreciationPct / 100, -daysBefore / 365);
  return round10(first.sell * factor * (1 + ctx.rng.float(-0.004, 0.004)));
}

// ---------- builders ----------

function buildStaff(ctx: Ctx): void {
  const { state, nowIso } = ctx;
  const make = (id: ID, adminRole: AdminRole, name: string, nameBn: string, email: string, phone: string): User => ({
    id,
    role: 'admin',
    adminRole,
    name,
    nameBn,
    email,
    phone,
    avatarUrl: undefined,
    country: 'BD',
    isNrb: false,
    lang: 'en',
    currency: 'BDT',
    createdAt: '2025-06-15T04:00:00.000Z',
    approvedAt: '2025-06-15T04:00:00.000Z',
    registrationStatus: 'approved',
    kyc: { level: 2, status: 'approved', idType: 'nid', pep: false, documents: [] },
    referralCode: `STAFF${id.slice(2, 5).toUpperCase()}`,
    twoFactor: true,
    leaderboardOptOut: true,
    notificationPrefs: { inApp: true, email: true, sms: false },
  });
  const staff: User[] = [
    make('a-super', 'super_admin', 'Farhana Karim', 'ফারহানা করিম', 'farhana.karim@lakesidepavilion.com.bd', '+8801711000001'),
    make('a-compliance', 'compliance', 'Tanvir Hossain', 'তানভীর হোসেন', 'tanvir.hossain@lakesidepavilion.com.bd', '+8801711000002'),
    make('a-compliance-2', 'compliance', 'Sadia Rahman', 'সাদিয়া রহমান', 'sadia.rahman@lakesidepavilion.com.bd', '+8801711000003'),
    make('a-finance', 'finance', 'Mahmud Alam', 'মাহমুদ আলম', 'mahmud.alam@lakesidepavilion.com.bd', '+8801711000004'),
    make('a-finance-2', 'finance', 'Nusrat Jahan', 'নুসরাত জাহান', 'nusrat.jahan@lakesidepavilion.com.bd', '+8801711000005'),
    make('a-property', 'property_manager', 'Imran Chowdhury', 'ইমরান চৌধুরী', 'imran.chowdhury@lakesidepavilion.com.bd', '+8801711000006'),
    make('a-moderator', 'community_moderator', 'Mithila Sen', 'মিথিলা সেন', 'mithila.sen@lakesidepavilion.com.bd', '+8801711000007'),
    make('a-support', 'support', 'Rakib Sarker', 'রাকিব সরকার', 'rakib.sarker@lakesidepavilion.com.bd', '+8801711000008'),
  ];
  for (const s of staff) {
    state.staff[s.id] = s;
    (ctx.staffIds[s.adminRole!] ||= []).push(s.id);
  }
  void nowIso;
}

function buildProperties(ctx: Ctx): void {
  const { rng, state, id } = ctx;
  for (const spec of PROPERTY_SPECS) {
    ctx.specs[spec.id] = spec;
    const r = rng.fork(`prop:${spec.id}`);

    // price history: 91 points ending today
    const days = 90;
    const annual = spec.annualAppreciationPct / 100;
    const start = spec.sharePrice / Math.pow(1 + annual, days / 365);
    const dailyDrift = Math.log(spec.sharePrice / start) / days;
    const series: PricePoint[] = [];
    let p = start;
    for (let i = days; i >= 0; i--) {
      if (i === 0) p = spec.sharePrice;
      else if (i < days) p = p * Math.exp(dailyDrift + r.normal(0, 0.0022));
      const sell = round10(p);
      const buyBack = round10(sell * (1 - spec.spreadPct / 100));
      const d = new Date(ctx.nowMs - i * DAY_MS);
      d.setUTCHours(3, 0, 0, 0); // 09:00 Dhaka
      series.push({ date: d.toISOString(), sell, buyBack });
    }
    state.priceHistory[spec.id] = series;

    // milestones from overall progress
    let remaining = spec.overallProgress;
    const milestones: Milestone[] = MILESTONE_TEMPLATE.map((m, idx) => {
      let progressPct = 0;
      if (remaining >= m.weightPct) {
        progressPct = 100;
        remaining -= m.weightPct;
      } else if (remaining > 0) {
        progressPct = Math.round((remaining / m.weightPct) * 100);
        remaining = 0;
      }
      // let one later milestone start early (services rough-in often overlaps structure)
      if (progressPct === 0 && idx === 6 && spec.overallProgress > 40) progressPct = r.int(5, 15);
      const startedDaysAgo = progressPct > 0 ? 420 - idx * 40 - r.int(0, 20) : undefined;
      const photos =
        progressPct > 0
          ? Array.from({ length: Math.min(3, 1 + Math.floor(progressPct / 40)) }, (_, k) => ({
              url: MILESTONE_PHOTOS[(idx + k) % MILESTONE_PHOTOS.length],
              caption: `${m.name} — site photo ${k + 1}`,
              takenAt: ctx.ago(r.int(3, 120) + k * 20),
            }))
          : [];
      return {
        id: id('ms'),
        name: m.name,
        weightPct: m.weightPct,
        progressPct,
        startedAt: startedDaysAgo ? ctx.ago(startedDaysAgo) : undefined,
        completedAt: progressPct === 100 ? ctx.ago(Math.max(5, (startedDaysAgo ?? 100) - 60)) : undefined,
        photos,
      };
    });

    const documents: PropertyDocument[] = [
      { id: id('doc'), title: 'Investor brochure', kind: 'brochure', url: `/documents/${spec.slug}/brochure.pdf`, sizeKb: 8_400 + r.int(0, 2000), publishedAt: ctx.ago(200), public: true },
      { id: id('doc'), title: 'Floor plans', kind: 'floor_plan', url: `/documents/${spec.slug}/floor-plans.pdf`, sizeKb: 3_200 + r.int(0, 900), publishedAt: ctx.ago(180), public: true },
      { id: id('doc'), title: 'Approvals (RAJUK plan, DoE clearance)', kind: 'approval', url: `/documents/${spec.slug}/approvals.pdf`, sizeKb: 1_100 + r.int(0, 400), publishedAt: ctx.ago(170), public: true },
      { id: id('doc'), title: 'Independent valuation report', kind: 'valuation', url: `/documents/${spec.slug}/valuation.pdf`, sizeKb: 2_600 + r.int(0, 500), publishedAt: ctx.ago(45), public: false },
      { id: id('doc'), title: 'Monthly engineer report', kind: 'report', url: `/documents/${spec.slug}/engineer-report.pdf`, sizeKb: 1_900 + r.int(0, 600), publishedAt: ctx.ago(12), public: true },
    ];

    const sharesSold = Math.round(spec.totalShares * spec.soldFraction);
    const property: Property = {
      id: spec.id,
      slug: spec.slug,
      name: spec.name,
      nameBn: spec.nameBn,
      type: spec.type,
      status: spec.status,
      headline: spec.headline,
      description: spec.description,
      location: LOCATION,
      images: spec.images,
      viewer: { unit: spec.viewerUnit, vrAvailable: false },
      totalShares: spec.totalShares,
      sharesAvailable: spec.totalShares - sharesSold,
      sharePrice: spec.sharePrice,
      buyBackPrice: series[series.length - 1].buyBack,
      minShares: spec.minShares,
      maxSharesPerInvestor: spec.maxSharesPerInvestor,
      valuation: Math.round(spec.totalShares * spec.sharePrice * 1.02),
      valuationDate: ctx.ago(45),
      areaSqft: spec.areaSqft,
      floors: spec.floors,
      amenities: spec.amenities,
      milestones,
      documents,
      tradingFrozen: spec.tradingFrozen ?? false,
      createdAt: '2025-07-01T04:00:00.000Z',
    };
    state.properties[spec.id] = property;
  }
}

interface UserPlan {
  user: User;
  gender: 'm' | 'f';
}

function buildKyc(ctx: Ctx, status: KycStatus, createdAt: ISODate, isNrb: boolean, nameForNominee: string): KycProfile {
  const { rng, id } = ctx;
  const idType = isNrb && rng.chance(0.6) ? 'passport' : 'nid';
  const docs: KycDocument[] = [];
  const docStatus = status === 'approved' ? 'accepted' : status === 'needs_changes' ? 'rejected' : 'pending';
  // Placeholder document images live in app/public/uploads/kyc/ so the admin viewers show something for seeded investors.
  const PLACEHOLDER: Partial<Record<KycDocument['kind'], string>> = { nid_front: '/uploads/kyc/nid-front.svg', nid_back: '/uploads/kyc/nid-back.svg', passport: '/uploads/kyc/passport.svg', selfie: '/uploads/kyc/selfie.svg', address_proof: '/uploads/kyc/address-proof.svg' };
  const pushDoc = (kind: KycDocument['kind'], fileName: string, st: KycDocument['status'] = docStatus) =>
    docs.push({ id: id('kd'), kind, fileName, dataUrl: PLACEHOLDER[kind], uploadedAt: addDays(createdAt, rng.int(0, 2)), status: st });
  if (status !== 'draft') {
    if (idType === 'nid') {
      pushDoc('nid_front', 'nid-front.jpg');
      pushDoc('nid_back', 'nid-back.jpg', status === 'needs_changes' ? 'rejected' : docStatus);
    } else pushDoc('passport', 'passport.jpg');
    pushDoc('selfie', 'selfie.jpg', status === 'needs_changes' ? 'accepted' : docStatus);
    if (rng.chance(0.5)) pushDoc('address_proof', 'utility-bill.pdf', status === 'needs_changes' ? 'accepted' : docStatus);
    if (rng.chance(0.35)) pushDoc('tin', 'tin-certificate.pdf', status === 'needs_changes' ? 'accepted' : docStatus);
  } else if (rng.chance(0.5)) pushDoc('nid_front', 'nid-front.jpg', 'pending');

  const divisionName = isNrb ? 'Dhaka' : rng.weighted([['Dhaka', 55], ['Chattogram', 15], ['Sylhet', 10], ['Rajshahi', 5], ['Khulna', 5], ['Barishal', 3], ['Rangpur', 3], ['Mymensingh', 4]]);
  const div = DIVISIONS[divisionName];
  const level: KycProfile['level'] = status === 'draft' ? 0 : rng.chance(0.65) ? 2 : 1;
  const dob = new Date(Date.UTC(1962 + rng.int(0, 40), rng.int(0, 11), rng.int(1, 28))).toISOString();
  const submittedAt = status === 'draft' ? undefined : addDays(createdAt, rng.int(0, 3));
  const reviewed = status === 'approved' || status === 'rejected' || status === 'needs_changes';
  const reviewerPool = ctx.staffIds.compliance ?? [];
  const reviewNote =
    status === 'needs_changes'
      ? rng.pick(['NID back image is blurred; please re-upload.', 'Address proof older than 3 months.', 'Nominee NID number does not match the name.', 'Selfie does not match the ID photo clearly; retake in daylight.'])
      : status === 'rejected'
        ? rng.pick(['Identity could not be verified against the EC database.', 'Duplicate account detected.', 'Source of funds not acceptable.'])
        : status === 'approved' && rng.chance(0.2)
          ? 'Checked against EC database; all documents legible.'
          : undefined;
  const kyc: KycProfile = {
    level,
    status,
    submittedAt,
    reviewedAt: reviewed && submittedAt ? addDays(submittedAt, rng.int(0, 2)) : undefined,
    reviewerId: reviewed && reviewerPool.length ? rng.pick(reviewerPool) : undefined,
    reviewNote,
    idType,
    idNumber: status === 'draft' ? undefined : idType === 'nid' ? `${rng.int(1000000000, 9999999999)}` : `A${rng.int(10000000, 99999999)}`,
    dateOfBirth: dob,
    address:
      status === 'draft'
        ? undefined
        : {
            line1: `${rng.pick(['House', 'Flat', 'Holding'])} ${rng.int(1, 120)}, Road ${rng.int(1, 30)}`,
            division: divisionName,
            district: rng.pick(div.districts),
            upazila: rng.pick(div.upazilas),
            postcode: `${rng.int(1000, 9400)}`,
            country: 'BD',
          },
    occupation: status === 'draft' ? undefined : rng.pick(OCCUPATIONS),
    incomeBand: status === 'draft' ? undefined : rng.weighted([['<25k', 5], ['25-50k', 20], ['50-100k', 35], ['100-250k', 28], ['250k+', 12]]),
    sourceOfFunds: status === 'draft' ? undefined : isNrb ? 'Remittance' : rng.pick(SOURCES_OF_FUNDS),
    tin: level === 2 ? `${rng.int(100000000000, 999999999999)}` : undefined,
    pep: rng.chance(0.01),
    riskScore: status === 'draft' ? undefined : rng.int(2, 8),
    nominee:
      status === 'draft'
        ? undefined
        : {
            name: `${rng.pick(rng.chance(0.5) ? MALE_FIRST : FEMALE_FIRST)[0]} ${nameForNominee.split(' ').pop()}`,
            relation: rng.pick(RELATIONS),
            nid: `${rng.int(1000000000, 9999999999)}`,
            sharePct: 100,
          },
    nominees: undefined,
    payout:
      status === 'draft'
        ? undefined
        : rng.chance(0.55)
          ? { type: 'bank', accountName: nameForNominee, accountNumber: `${rng.int(1000000000000, 9999999999999)}`, bankName: rng.pick(BANKS), branch: rng.pick(['Gulshan', 'Banani', 'Motijheel', 'Dhanmondi', 'Uttara', 'Agrabad', 'Sylhet']), routingNumber: `${rng.int(100000000, 999999999)}` }
          : { type: rng.weighted([['bkash', 60], ['nagad', 25], ['rocket', 10], ['upay', 5]]), accountName: nameForNominee, accountNumber: `01${rng.int(300000000, 999999999)}` },
    documents: docs,
    termsSignedAt: submittedAt,
  };
  if (kyc.nominee) kyc.nominees = [kyc.nominee];
  if (kyc.riskScore !== undefined) {
    // five questions, each scored 1-4; sum maps to the stored 1-10 score
    const base = Math.max(1, Math.min(4, Math.round(kyc.riskScore / 2.5)));
    kyc.riskAnswers = [base, Math.max(1, base - 1), base, Math.min(4, base + 1), base];
  }
  return kyc;
}

function buildUsers(ctx: Ctx): UserPlan[] {
  const { rng, state, id } = ctx;
  const usedPhones = new Set<string>();
  const plans: UserPlan[] = [];
  const TOTAL = 2000;

  // status buckets (index after shuffle)
  const buckets: { status: KycStatus; registration: User['registrationStatus']; n: number }[] = [
    { status: 'submitted', registration: 'pending', n: 40 },
    { status: 'submitted', registration: 'approved', n: 30 },
    { status: 'under_review', registration: 'approved', n: 30 },
    { status: 'needs_changes', registration: 'approved', n: 20 },
    { status: 'rejected', registration: 'rejected', n: 10 },
    { status: 'draft', registration: 'approved', n: 30 },
  ];
  const assignments: { status: KycStatus; registration: User['registrationStatus'] }[] = [];
  for (const b of buckets) for (let i = 0; i < b.n; i++) assignments.push({ status: b.status, registration: b.registration });
  while (assignments.length < TOTAL) assignments.push({ status: 'approved', registration: 'approved' });
  rng.shuffle(assignments);

  for (let i = 0; i < TOTAL; i++) {
    const gender: 'm' | 'f' = rng.chance(0.58) ? 'm' : 'f';
    const first = rng.pick(gender === 'm' ? MALE_FIRST : FEMALE_FIRST);
    const sur = rng.pick(SURNAMES);
    const name = `${first[0]} ${sur[0]}`;
    const nameBn = `${first[1]} ${sur[1]}`;
    const isNrb = rng.chance(0.16);
    const country = isNrb ? rng.weighted(NRB_COUNTRIES.map((c) => [c[0], c[2]] as const)) : 'BD';
    const assignment = assignments[i];
    // created: recent statuses are recent accounts
    const daysAgo =
      assignment.status === 'approved'
        ? Math.round(Math.min(450, Math.abs(rng.normal(200, 130))) + 2)
        : assignment.status === 'draft'
          ? rng.int(0, 20)
          : rng.int(0, 12);
    const createdAt = ctx.ago(daysAgo, 12);
    const emailLocal = `${first[0].toLowerCase()}.${sur[0].toLowerCase()}${rng.int(1, 999)}`;
    const user: User = {
      id: id('u'),
      role: 'investor',
      name,
      nameBn,
      email: `${emailLocal}@${rng.pick(EMAIL_DOMAINS)}`,
      phone: makePhone(rng, usedPhones),
      avatarUrl: rng.chance(0.3) ? `@assets/avatar-${String(rng.int(1, 12)).padStart(2, '0')}.png` : undefined,
      country,
      isNrb,
      lang: isNrb ? 'en' : rng.chance(0.4) ? 'bn' : 'en',
      currency: isNrb && rng.chance(0.6) ? 'USD' : 'BDT',
      createdAt,
      approvedAt: assignment.registration === 'approved' ? addDays(createdAt, rng.int(0, 2)) : undefined,
      registrationStatus: assignment.registration,
      kyc: buildKyc(ctx, assignment.status, createdAt, isNrb, name),
      referralCode: referralCodeFor(rng, name),
      twoFactor: rng.chance(0.35),
      leaderboardOptOut: rng.chance(0.08),
      notificationPrefs: { inApp: true, email: rng.chance(0.9), sms: rng.chance(0.7) },
    };
    plans.push({ user, gender });
  }

  // demo investor and owner (explicit, stable)
  const rahim: User = {
    id: DEMO_IDS.investor,
    role: 'investor',
    name: 'Rahim Uddin',
    nameBn: 'রহিম উদ্দিন',
    email: 'rahim.uddin@gmail.com',
    phone: '+8801712345678',
    avatarUrl: '@assets/avatar-01.png',
    country: 'BD',
    isNrb: false,
    lang: 'en',
    currency: 'BDT',
    createdAt: ctx.ago(420),
    approvedAt: ctx.ago(419),
    registrationStatus: 'approved',
    kyc: buildKyc(ctx, 'approved', ctx.ago(420), false, 'Rahim Uddin'),
    referralCode: 'RAHIM2026',
    twoFactor: true,
    leaderboardOptOut: false,
    notificationPrefs: { inApp: true, email: true, sms: true },
  };
  rahim.kyc.level = 2;
  rahim.kyc.occupation = 'Software engineer';
  rahim.kyc.address = { line1: 'House 14, Road 7, Block C', division: 'Dhaka', district: 'Dhaka', upazila: 'Banani', postcode: '1213', country: 'BD' };
  usedPhones.add(rahim.phone);

  const nasrin: User = {
    id: DEMO_IDS.owner,
    role: 'owner',
    name: 'Nasrin Akter',
    nameBn: 'নাসরিন আক্তার',
    email: 'nasrin.akter@outlook.com',
    phone: '+8801811223344',
    avatarUrl: '@assets/avatar-02.png',
    country: 'GB',
    isNrb: true,
    lang: 'en',
    currency: 'USD',
    createdAt: ctx.ago(380),
    approvedAt: ctx.ago(379),
    registrationStatus: 'approved',
    kyc: buildKyc(ctx, 'approved', ctx.ago(380), true, 'Nasrin Akter'),
    referralCode: 'NASRIN2026',
    twoFactor: true,
    leaderboardOptOut: false,
    notificationPrefs: { inApp: true, email: true, sms: true },
  };
  nasrin.kyc.level = 2;
  usedPhones.add(nasrin.phone);

  plans.unshift({ user: rahim, gender: 'm' }, { user: nasrin, gender: 'f' });
  for (const p of plans) state.users[p.user.id] = p.user;
  return plans;
}

function buildReferrals(ctx: Ctx, plans: UserPlan[]): void {
  const { rng, state, id } = ctx;
  const byCreated = plans.map((p) => p.user).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // Rahim's tree: 4 direct invitees, one of whom invited 2 more
  const candidates = byCreated.filter((u) => u.id !== DEMO_IDS.investor && u.id !== DEMO_IDS.owner && u.createdAt > ctx.ago(300));
  const direct = rng.sample(candidates, 4);
  for (const u of direct) u.referredBy = DEMO_IDS.investor;
  const grand = rng.sample(candidates.filter((u) => !u.referredBy && u.createdAt > direct[0].createdAt), 2);
  for (const u of grand) u.referredBy = direct[0].id;

  for (let i = 60; i < byCreated.length; i++) {
    const u = byCreated[i];
    if (u.referredBy || u.id === DEMO_IDS.investor) continue;
    if (!rng.chance(0.3)) continue;
    const inviter = byCreated[rng.int(0, i - 1)];
    if (inviter.id === u.id) continue;
    u.referredBy = inviter.id;
  }
  for (const u of byCreated) {
    if (!u.referredBy) continue;
    const ref: Referral = {
      id: id('ref'),
      inviterId: u.referredBy,
      inviteeId: u.id,
      createdAt: u.createdAt,
      inviteeKycApproved: u.kyc.status === 'approved',
      status: 'pending',
      fraudFlags: [],
    };
    state.referrals[ref.id] = ref;
  }
}

interface LotPlan {
  userId: ID;
  propertyId: ID;
  shares: number;
  purchasedAt: ISODate;
}

function createBuy(ctx: Ctx, plan: LotPlan, opts: { status: 'confirmed' | 'verifying' | 'pending_payment' | 'rejected'; method?: PaymentMethod }): { order: Order; payment?: Payment; lot?: Lot } {
  const { rng, state, id } = ctx;
  const unitPrice = priceOn(ctx, plan.propertyId, plan.purchasedAt);
  const subtotal = unitPrice * plan.shares;
  const fees = orderFee(subtotal, state.settings);
  const total = subtotal + fees;
  const orderCreatedAt = new Date(new Date(plan.purchasedAt).getTime() - rng.int(2, 36) * 3_600_000).toISOString();
  const order: Order = {
    id: id('ord'),
    userId: plan.userId,
    side: 'buy',
    lines: [{ propertyId: plan.propertyId, shares: plan.shares, unitPrice }],
    subtotal,
    fees,
    penalties: 0,
    total,
    status: opts.status,
    createdAt: orderCreatedAt,
    updatedAt: opts.status === 'pending_payment' ? orderCreatedAt : plan.purchasedAt,
  };
  let payment: Payment | undefined;
  let lot: Lot | undefined;
  if (opts.status !== 'pending_payment') {
    const method = opts.method ?? rng.weighted(METHOD_WEIGHTS);
    const submittedAt = new Date(new Date(orderCreatedAt).getTime() + rng.int(5, 90) * 60_000).toISOString();
    const financePool = ctx.staffIds.finance;
    const verified = opts.status === 'confirmed';
    payment = {
      id: id('pay'),
      orderId: order.id,
      userId: plan.userId,
      method,
      amount: total,
      reference: method === 'deposit_slip' && rng.chance(0.3) ? undefined : txnRef(rng, method),
      slipDataUrl: method === 'deposit_slip' ? '/uploads/slips/deposit-slip.svg' : method === 'pay_order' ? '/uploads/slips/pay-order.svg' : undefined,
      status: verified ? 'verified' : opts.status === 'rejected' ? 'rejected' : 'awaiting_verification',
      submittedAt,
      verifiedAt: verified || opts.status === 'rejected' ? plan.purchasedAt : undefined,
      verifiedBy: verified || opts.status === 'rejected' ? financePool[0] : undefined,
      checkedBy: verified && total >= (state.settings?.makerCheckerThreshold ?? 500_000) ? financePool[1] : undefined,
      note: opts.status === 'rejected' ? rng.pick(['Transaction ID not found at bKash.', 'Slip amount does not match the order.', 'Duplicate reference.']) : undefined,
    };
    order.paymentId = payment.id;
    if (opts.status === 'rejected') order.adminNote = payment.note;
    if (verified) {
      lot = {
        id: id('lot'),
        userId: plan.userId,
        propertyId: plan.propertyId,
        shares: plan.shares,
        unitPrice,
        purchasedAt: plan.purchasedAt,
        maturesAt: maturityDate(plan.purchasedAt, DEFAULT_SHARE_RULES),
        status: 'active',
        orderId: order.id,
      };
      order.approvedBy = payment.verifiedBy;
    }
  }
  state.orders[order.id] = order;
  if (payment) state.payments[payment.id] = payment;
  if (lot) state.lots[lot.id] = lot;
  return { order, payment, lot };
}

function createSell(ctx: Ctx, lot: Lot, at: ISODate, status: 'confirmed' | 'verifying'): Order {
  const { state, id } = ctx;
  const spec = ctx.specs[lot.propertyId];
  const sellPrice = priceOn(ctx, lot.propertyId, at);
  const buyBack = round10(sellPrice * (1 - spec.spreadPct / 100));
  const daysHeld = Math.floor((new Date(at).getTime() - new Date(lot.purchasedAt).getTime()) / DAY_MS);
  const matured = new Date(at).getTime() >= new Date(lot.maturesAt).getTime();
  const penaltyPct = matured ? 0 : daysHeld >= 180 ? 2.5 : daysHeld >= 90 ? 5 : 0;
  const gross = buyBack * lot.shares;
  const penaltyAmount = Math.round((gross * penaltyPct) / 100);
  const order: Order = {
    id: id('ord'),
    userId: lot.userId,
    side: 'sell',
    lines: [{ propertyId: lot.propertyId, shares: lot.shares, unitPrice: buyBack, lotId: lot.id, penaltyPct, penaltyAmount }],
    subtotal: gross,
    fees: 0,
    penalties: penaltyAmount,
    total: gross - penaltyAmount,
    status,
    createdAt: at,
    updatedAt: at,
    approvedBy: status === 'confirmed' ? ctx.staffIds.finance[0] : undefined,
  };
  state.orders[order.id] = order;
  lot.status = status === 'confirmed' ? 'sold' : 'pending_sale';
  return order;
}

function buildHoldings(ctx: Ctx, plans: UserPlan[]): void {
  const { rng, state } = ctx;
  const propIds = PROPERTY_SPECS.map((p) => p.id);
  const propWeights: (readonly [ID, number])[] = [
    ['p-suites-a', 30], ['p-apartments-b', 24], ['p-retail', 20], ['p-dining', 10], ['p-fitness', 9], ['p-residences-2', 7],
  ];
  const approved = plans.map((p) => p.user).filter((u) => u.kyc.status === 'approved' && u.registrationStatus === 'approved' && u.id !== DEMO_IDS.investor);

  // Rahim: 3 properties, one past maturity, one in penalty band, one locked, one pending order
  createBuy(ctx, { userId: DEMO_IDS.investor, propertyId: 'p-suites-a', shares: 40, purchasedAt: ctx.ago(400) }, { status: 'confirmed', method: 'bank_transfer' });
  createBuy(ctx, { userId: DEMO_IDS.investor, propertyId: 'p-retail', shares: 60, purchasedAt: ctx.ago(120) }, { status: 'confirmed', method: 'bkash' });
  createBuy(ctx, { userId: DEMO_IDS.investor, propertyId: 'p-dining', shares: 50, purchasedAt: ctx.ago(30) }, { status: 'confirmed', method: 'nagad' });
  createBuy(ctx, { userId: DEMO_IDS.investor, propertyId: 'p-suites-a', shares: 12, purchasedAt: ctx.ago(200) }, { status: 'confirmed', method: 'card' });
  createBuy(ctx, { userId: DEMO_IDS.investor, propertyId: 'p-fitness', shares: 20, purchasedAt: ctx.ago(0, 1) }, { status: 'pending_payment' });

  // Nasrin (owner) also holds a few shares
  createBuy(ctx, { userId: DEMO_IDS.owner, propertyId: 'p-apartments-b', shares: 30, purchasedAt: ctx.ago(350) }, { status: 'confirmed', method: 'bank_transfer' });

  // general population: ~60% of approved investors hold 1-4 lots
  const holders = approved.filter(() => rng.chance(0.6));
  const allLots: Lot[] = [];
  for (const u of holders) {
    const createdMs = new Date(u.createdAt).getTime();
    const maxDays = Math.min(400, Math.floor((ctx.nowMs - createdMs) / DAY_MS) - 1);
    if (maxDays < 1) continue;
    const n = rng.weighted([[1, 45], [2, 30], [3, 17], [4, 8]]);
    for (let k = 0; k < n; k++) {
      const propertyId = rng.weighted(propWeights);
      const spec = ctx.specs[propertyId];
      const shares = Math.max(spec.minShares, Math.round(Math.abs(rng.normal(0, 1)) * 18 + spec.minShares + rng.int(0, 6)));
      const purchasedAt = ctx.ago(rng.int(1, maxDays), 10);
      const { lot } = createBuy(ctx, { userId: u.id, propertyId, shares, purchasedAt }, { status: 'confirmed' });
      if (lot) allLots.push(lot);
    }
  }

  // some matured lots sold back, a few pending sell-backs
  const matured = allLots.filter((l) => new Date(l.maturesAt).getTime() < ctx.nowMs - 10 * DAY_MS);
  for (const lot of rng.sample(matured, Math.floor(matured.length * 0.12))) {
    const at = ctx.ago(rng.int(1, Math.max(1, Math.floor((ctx.nowMs - new Date(lot.maturesAt).getTime()) / DAY_MS) - 1)), 8);
    createSell(ctx, lot, at, 'confirmed');
  }
  const earlyBand = allLots.filter((l) => l.status === 'active' && new Date(l.purchasedAt).getTime() < ctx.nowMs - 95 * DAY_MS);
  for (const lot of rng.sample(earlyBand, 8)) createSell(ctx, lot, ctx.ago(rng.int(0, 4), 10), 'verifying');
  for (const lot of rng.sample(allLots.filter((l) => l.status === 'active' && new Date(l.maturesAt).getTime() < ctx.nowMs), 6)) {
    createSell(ctx, lot, ctx.ago(rng.int(0, 3), 10), 'verifying');
  }

  // queue items: 25 awaiting verification, 5 rejected, 8 pending payment
  const recentBuyers = rng.sample(approved, 40);
  recentBuyers.forEach((u, i) => {
    const propertyId = rng.weighted(propWeights);
    const spec = ctx.specs[propertyId];
    const shares = spec.minShares + rng.int(2, 60);
    const purchasedAt = ctx.ago(rng.float(0, 3), 6);
    if (i < 25) createBuy(ctx, { userId: u.id, propertyId, shares, purchasedAt }, { status: 'verifying', method: PAYMENT_METHODS[i % PAYMENT_METHODS.length] });
    else if (i < 30) createBuy(ctx, { userId: u.id, propertyId, shares, purchasedAt: ctx.ago(rng.int(3, 20)) }, { status: 'rejected' });
    else createBuy(ctx, { userId: u.id, propertyId, shares, purchasedAt }, { status: 'pending_payment' });
  });

  // large payments (maker-checker) for a few investors
  for (const u of rng.sample(approved, 12)) {
    const propertyId = rng.pick(['p-suites-a', 'p-apartments-b', 'p-residences-2']);
    createBuy(ctx, { userId: u.id, propertyId, shares: rng.int(60, 200), purchasedAt: ctx.ago(rng.int(5, 300), 8) }, { status: 'confirmed', method: rng.pick(['bank_transfer', 'pay_order', 'netbanking']) });
  }

  // referral qualification from first verified purchase
  const firstBuyByUser = new Map<ID, Order>();
  const sortedOrders = Object.values(state.orders).filter((o) => o.side === 'buy' && o.status === 'confirmed').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const o of sortedOrders) if (!firstBuyByUser.has(o.userId)) firstBuyByUser.set(o.userId, o);
  const qualifiedByInviter = new Map<ID, number>();
  const refs = Object.values(state.referrals).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const ref of refs) {
    const first = firstBuyByUser.get(ref.inviteeId);
    if (ref.inviteeKycApproved && first) {
      const count = qualifiedByInviter.get(ref.inviterId) ?? 0;
      const bonus = affiliateBonus(first.subtotal, count, DEFAULT_AFFILIATE_RULES);
      ref.firstPurchaseOrderId = first.id;
      ref.bonusInviter = bonus.inviter;
      ref.bonusInvitee = bonus.invitee;
      ref.status = rng.chance(0.55) ? 'paid' : 'qualified';
      qualifiedByInviter.set(ref.inviterId, count + 1);
    }
  }
  // fraud flags on a handful
  for (const ref of rng.sample(refs, 6)) {
    ref.status = 'flagged';
    ref.fraudFlags = [rng.pick(['self_referral', 'shared_device', 'shared_nid', 'velocity'])];
  }
  for (const ref of rng.sample(refs.filter((r) => r.status === 'paid'), 3)) ref.status = 'clawed_back';

  // payouts
  const inviters = Array.from(qualifiedByInviter.keys());
  rng.sample(inviters, Math.min(40, inviters.length)).forEach((userId, i) => {
    const total = Object.values(state.referrals).filter((r) => r.inviterId === userId && (r.status === 'paid' || r.status === 'qualified')).reduce((a, r) => a + (r.bonusInviter ?? 0), 0);
    if (total <= 0) return;
    const status: PayoutRequest['status'] = i % 5 === 0 ? 'requested' : i % 5 === 1 ? 'batched' : i % 7 === 3 ? 'rejected' : 'paid';
    const p: PayoutRequest = { id: ctx.id('po'), userId, amount: total, requestedAt: ctx.ago(rng.int(1, 120)), status, batchId: status === 'batched' || status === 'paid' ? `batch-${rng.int(2025001, 2026010)}` : undefined };
    state.payouts[p.id] = p;
  });
  // rahim has one paid payout and one requested
  state.payouts['po-rahim-1'] = { id: 'po-rahim-1', userId: DEMO_IDS.investor, amount: 6_400, requestedAt: ctx.ago(80), status: 'paid', batchId: 'batch-2026007' };
  state.payouts['po-rahim-2'] = { id: 'po-rahim-2', userId: DEMO_IDS.investor, amount: 3_200, requestedAt: ctx.ago(3), status: 'requested' };

  // trades feed: last 300 confirmed buys/sells
  const feedOrders = Object.values(state.orders).filter((o) => o.status === 'confirmed').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 300);
  state.trades = feedOrders.map((o): Trade => ({
    id: ctx.id('tr'),
    propertyId: o.lines[0].propertyId,
    side: o.side,
    shares: o.lines[0].shares,
    unitPrice: o.lines[0].unitPrice,
    at: o.updatedAt,
    investorDisplay: anonymiseName(state.users[o.userId]?.name ?? 'Investor'),
  }));
  void propIds;
}

function buildPurchases(ctx: Ctx, plans: UserPlan[]): void {
  const { rng, state, id } = ctx;
  const approved = plans.map((p) => p.user).filter((u) => u.kyc.status === 'approved' && u.kyc.level === 2 && u.id !== DEMO_IDS.investor && u.id !== DEMO_IDS.owner);
  const buyers = [state.users[DEMO_IDS.owner], ...rng.sample(approved, 11)];
  const statuses: PermanentPurchase['status'][] = ['handed_over', 'handed_over', 'registered', 'registered', 'registered', 'in_progress', 'in_progress', 'in_progress', 'in_progress', 'booked', 'booked', 'cancelled'];
  const unitProps = ['p-suites-a', 'p-apartments-b', 'p-retail'];

  buyers.forEach((buyer, i) => {
    const status = statuses[i];
    const propertyId = i === 0 ? 'p-apartments-b' : rng.pick(unitProps);
    const level = rng.int(3, 15);
    const unitLabel =
      propertyId === 'p-retail'
        ? `Podium Level ${rng.int(1, 4)}, Unit R-${rng.int(101, 420)}`
        : `${propertyId === 'p-suites-a' ? 'Tower A' : 'Tower B'}, Level ${level}, ${propertyId === 'p-suites-a' ? 'Suite' : 'Apartment'} ${level}${String(rng.int(1, 18)).padStart(2, '0')}`;
    const price = round10(propertyId === 'p-retail' ? rng.int(12_000_000, 25_000_000) : propertyId === 'p-suites-a' ? rng.int(18_000_000, 32_000_000) : rng.int(25_000_000, 42_000_000));
    const createdAt = ctx.ago(status === 'handed_over' ? rng.int(330, 420) : status === 'registered' ? rng.int(200, 320) : status === 'in_progress' ? rng.int(60, 200) : rng.int(5, 60));
    const installments: PermanentPurchase['installments'] = [];
    const booking = 500_000;
    const perInstalment = Math.round((price - booking) / 6 / 1000) * 1000;
    const doneSteps = status === 'handed_over' ? 10 : status === 'registered' ? 9 : status === 'in_progress' ? rng.int(3, 7) : status === 'booked' ? 1 : 2;
    const paidInstalments = status === 'handed_over' || status === 'registered' ? 6 : status === 'in_progress' ? rng.int(1, 4) : 0;
    // completed purchases paid on a compressed schedule so every paid instalment is in the past
    const daysSinceCreated = Math.floor((ctx.nowMs - new Date(createdAt).getTime()) / DAY_MS);
    const gapDays = status === 'handed_over' || status === 'registered' ? Math.max(20, Math.min(90, Math.floor((daysSinceCreated - 45) / 6))) : 90;
    let paidToDate = booking;
    for (let k = 0; k < 6; k++) {
      const dueAt = addDays(createdAt, 30 + k * gapDays);
      const paid = k < paidInstalments && new Date(dueAt).getTime() <= ctx.nowMs - DAY_MS;
      if (paid) paidToDate += perInstalment;
      installments.push({ dueAt, amount: perInstalment, paidAt: paid ? addDays(dueAt, -rng.int(0, 5)) : undefined, paymentId: paid ? id('pay') : undefined });
    }
    const steps: PaperworkStep[] = PAPERWORK_TEMPLATE.map((t, idx) => {
      let st: StepStatus = 'not_started';
      if (idx < doneSteps) st = 'done';
      else if (idx === doneSteps) st = status === 'cancelled' ? 'blocked' : t.actor === 'buyer' ? 'awaiting_buyer' : t.actor === 'office' || t.actor === 'developer' ? 'awaiting_admin' : 'in_progress';
      const fee = t.feePct ? Math.round((price * t.feePct) / 100) : t.feeFixed;
      const completedAt = st === 'done' ? addDays(createdAt, 10 + idx * 25) : undefined;
      const uploads: KycDocument[] = st === 'done' || st === 'in_progress' ? t.requiredDocuments.slice(0, st === 'done' ? t.requiredDocuments.length : 1).map((d) => ({ id: id('kd'), kind: 'other', fileName: `${d.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`, uploadedAt: completedAt ?? ctx.ago(rng.int(1, 10)), status: st === 'done' ? 'accepted' : 'pending' })) : [];
      return {
        id: id('step'),
        order: idx + 1,
        title: t.title,
        titleBn: t.titleBn,
        description: t.description,
        actor: t.actor,
        requiredDocuments: t.requiredDocuments,
        fee,
        feeNote: t.feeNote,
        status: st,
        dueAt: st === 'done' ? undefined : addDays(ctx.nowIso, (idx - doneSteps + 1) * 21),
        completedAt,
        assigneeId: t.actor === 'lawyer' || t.actor === 'office' ? ctx.staffIds.property_manager[0] : t.actor === 'developer' ? ctx.staffIds.super_admin[0] : undefined,
        uploads,
        notes: st === 'done' && rng.chance(0.4) ? [{ by: ctx.staffIds.property_manager[0], at: completedAt!, text: 'Verified and filed.' }] : st === 'in_progress' || st === 'awaiting_buyer' ? [{ by: ctx.staffIds.property_manager[0], at: ctx.ago(rng.int(1, 6)), text: t.actor === 'buyer' ? 'Please upload the listed documents to proceed.' : 'In hand with our legal team; expected within two weeks.' }] : [],
      };
    });
    const purchase: PermanentPurchase = {
      id: i === 0 ? 'pp-nasrin' : id('pp'),
      userId: buyer.id,
      propertyId,
      unitLabel,
      price,
      paidToDate: status === 'cancelled' ? booking : paidToDate,
      installments,
      steps,
      status,
      handoverAt: status === 'handed_over' ? addDays(createdAt, 300) : undefined,
      createdAt,
    };
    state.purchases[purchase.id] = purchase;

    if (status === 'handed_over' || status === 'registered') {
      if (buyer.id !== DEMO_IDS.owner) buyer.role = 'owner';
      const serviceCharges: OwnedUnit['serviceCharges'] = [];
      for (let m = 5; m >= 0; m--) {
        const d = new Date(ctx.nowMs - m * 30 * DAY_MS);
        const period = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        const dueAt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 10)).toISOString();
        serviceCharges.push({ id: id('sc'), period, amount: propertyId === 'p-retail' ? 18_500 : 12_800, dueAt, paidAt: m >= 1 || rng.chance(0.3) ? addDays(dueAt, -rng.int(0, 6)) : undefined });
      }
      const mr = ['AC not cooling in bedroom', 'Water pressure low on upper floors', 'Balcony door seal', 'Intercom not working', 'Corridor light flickering'];
      const unit: OwnedUnit = {
        id: i === 0 ? 'unit-nasrin' : id('unit'),
        userId: buyer.id,
        propertyId,
        unitLabel,
        purchaseId: purchase.id,
        handoverStatus: status === 'handed_over' ? 'done' : rng.chance(0.5) ? 'scheduled' : 'pending',
        serviceCharges,
        maintenanceRequests: rng.sample(mr, rng.int(1, 3)).map((title, k) => ({ id: id('mr'), title, status: k === 0 ? 'open' : rng.pick(['in_progress', 'closed']), createdAt: ctx.ago(rng.int(1, 60)) })),
      };
      state.ownedUnits[unit.id] = unit;
    }
  });
}

function buildCommunity(ctx: Ctx, plans: UserPlan[]): void {
  const { rng, state, id } = ctx;
  const approved = plans.map((p) => p.user).filter((u) => u.kyc.status === 'approved');
  const channels: Post['channel'][] = ['general', 'general', 'general', ...PROPERTY_SPECS.map((p) => p.id)];
  for (let i = 0; i < 60; i++) {
    const author = i === 0 ? state.users[DEMO_IDS.investor] : rng.pick(approved);
    const createdAt = ctx.ago(rng.float(0, 40), 12);
    const post: Post = {
      id: id('post'),
      channel: rng.pick(channels),
      authorId: author.id,
      text: POST_LINES[i % POST_LINES.length],
      createdAt,
      likes: rng.int(0, 48),
      replies: Array.from({ length: rng.weighted([[0, 35], [1, 30], [2, 20], [3, 10], [5, 5]]) }, () => ({ id: id('rep'), authorId: rng.chance(0.15) ? DEMO_IDS.propertyManager : rng.pick(approved).id, text: rng.pick(REPLY_LINES), createdAt: addDays(createdAt, rng.float(0.05, 3)) })),
      hidden: rng.chance(0.04),
    };
    state.posts[post.id] = post;
  }

  const noticeSpecs: Omit<Notice, 'id'>[] = [
    { title: 'Scheduled night concreting, Tower A levels 10-11', titleBn: 'টাওয়ার এ লেভেল ১০-১১ এ নির্ধারিত রাতের ঢালাই', body: 'Concreting continues 22:00-05:00 on three nights this week. Noise barriers are in place on the lake side.', bodyBn: 'এই সপ্তাহে তিন রাত ২২:০০-০৫:০০ পর্যন্ত ঢালাই চলবে। লেকের দিকে শব্দরোধী ব্যারিয়ার বসানো আছে।', source: 'maintenance', propertyId: 'p-suites-a', pinned: true, publishedAt: ctx.ago(2) },
    { title: 'বার্ষিক শেয়ারহোল্ডার সভা আহ্বান সংক্রান্ত বিজ্ঞপ্তি', body: 'লেকসাইড প্যাভিলিয়ন লিমিটেডের সম্মানিত শেয়ারহোল্ডারদের অবগতির জন্য জানানো যাচ্ছে যে, কোম্পানির বার্ষিক শেয়ারহোল্ডার সভা আগামী মাসের দ্বিতীয় শনিবার সকাল ১০:৩০ টায় পূর্বাচল সেলস লাউঞ্জে অনুষ্ঠিত হবে।\n\nসভায় প্রকল্পের অগ্রগতি, আর্থিক বিবরণী এবং আগামী বছরের কর্মপরিকল্পনা উপস্থাপন করা হবে। উপস্থিতি নিশ্চিত করতে পোর্টালের সাপোর্ট অংশ থেকে নিবন্ধন করার অনুরোধ করা হলো।\n\nসভায় অংশগ্রহণের সময় জাতীয় পরিচয়পত্র অথবা পাসপোর্ট সঙ্গে আনতে হবে।', source: 'admin', refNo: 'LP/MGT/2026/041', pinned: true, publishedAt: ctx.ago(1) },
    { title: 'শুধুমাত্র কোম্পানির দাপ্তরিক ব্যাংক হিসাবে অর্থ প্রদান প্রসঙ্গে', body: 'সম্প্রতি কিছু অসাধু চক্র কোম্পানির নাম ব্যবহার করে ব্যক্তিগত মোবাইল নম্বর ও ব্যাংক হিসাবে অর্থ গ্রহণের চেষ্টা করছে বলে আমরা জানতে পেরেছি।\n\nশেয়ার ক্রয় বা যেকোনো লেনদেনের অর্থ শুধুমাত্র পোর্টালে প্রদর্শিত লেকসাইড প্যাভিলিয়ন লিমিটেডের দাপ্তরিক ব্যাংক হিসাব ও মার্চেন্ট নম্বরে প্রদান করুন। অর্থ প্রদানের পর লেনদেন আইডি ও রসিদ পোর্টালে জমা দিন।\n\nকোনো কর্মকর্তা ব্যক্তিগত হিসাবে অর্থ চাইলে তাৎক্ষণিকভাবে ব্যবস্থাপনা কার্যালয়কে অবহিত করুন।', source: 'admin', refNo: 'LP/MGT/2026/038', pinned: true, publishedAt: ctx.ago(4) },
    { title: 'ত্রৈমাসিক প্রকল্প অগ্রগতি প্রতিবেদন প্রকাশ', body: 'চলতি ত্রৈমাসিকের প্রকল্প অগ্রগতি প্রতিবেদন প্রকাশিত হয়েছে। প্রতিবেদনে নির্মাণকাজের হালনাগাদ চিত্র, ব্যয়ের সারসংক্ষেপ এবং পরবর্তী ধাপের সময়সূচি অন্তর্ভুক্ত রয়েছে।\n\nপ্রতিবেদনটি পোর্টালের রিপোর্ট অংশ থেকে ডাউনলোড করা যাবে। কোনো প্রশ্ন থাকলে সাপোর্ট টিকেটের মাধ্যমে যোগাযোগ করুন।', source: 'property_management', refNo: 'LP/MGT/2026/036', pinned: false, publishedAt: ctx.ago(7) },
    { title: 'সরকারি ছুটি উপলক্ষে সেলস লাউঞ্জ বন্ধ থাকার বিজ্ঞপ্তি', body: 'সরকারি ছুটি উপলক্ষে আগামী সপ্তাহের বৃহস্পতিবার থেকে শনিবার পর্যন্ত পূর্বাচল সেলস লাউঞ্জ বন্ধ থাকবে। এ সময় পোর্টাল ও অনলাইন সাপোর্ট যথারীতি চালু থাকবে।\n\nছুটি শেষে রবিবার সকাল ১০:০০ টা থেকে স্বাভাবিক কার্যক্রম শুরু হবে।', source: 'property_management', refNo: 'LP/MGT/2026/033', pinned: false, publishedAt: ctx.ago(10) },
    { title: 'কেওয়াইসি তথ্য হালনাগাদের অনুরোধ', body: 'নিয়ন্ত্রক সংস্থার নির্দেশনা অনুযায়ী সকল বিনিয়োগকারীর কেওয়াইসি তথ্য হালনাগাদ রাখা বাধ্যতামূলক। যাঁদের জাতীয় পরিচয়পত্র, ঠিকানা বা নমিনির তথ্য পরিবর্তিত হয়েছে, তাঁদের আগামী ৩০ দিনের মধ্যে সেটিংস অংশ থেকে তথ্য হালনাগাদ করার অনুরোধ করা হলো।\n\nহালনাগাদ না করলে পরবর্তী লেনদেন অনুমোদনে বিলম্ব হতে পারে।', source: 'admin', refNo: 'LP/MGT/2026/029', pinned: false, publishedAt: ctx.ago(14) },
    { title: 'Independent valuation update', titleBn: 'স্বাধীন মূল্যায়ন হালনাগাদ', body: 'The semi-annual valuation of all Lakeside Pavilion assets will be published in Documents next month.', source: 'property_management', pinned: false, publishedAt: ctx.ago(9) },
    { title: 'Investor site visit: Saturday slots', titleBn: 'বিনিয়োগকারী সাইট পরিদর্শন: শনিবারের স্লট', body: 'Guided visits at 10:00 and 15:00 every Saturday. Book through Support. Closed shoes required.', bodyBn: 'প্রতি শনিবার ১০:০০ ও ১৫:০০ টায় গাইডেড পরিদর্শন। সাপোর্টের মাধ্যমে বুক করুন। বন্ধ জুতা আবশ্যক।', source: 'property_management', pinned: false, publishedAt: ctx.ago(12) },
    { title: 'Dewatering pump maintenance, basement B2', titleBn: 'বেসমেন্ট বি২ ডিওয়াটারিং পাম্প রক্ষণাবেক্ষণ', body: 'Pump 3 is out for service for two days; pumps 1, 2 and 4 cover the load.', source: 'maintenance', propertyId: 'p-retail', pinned: false, publishedAt: ctx.ago(15) },
    { title: 'Community leader election: voting open', titleBn: 'কমিউনিটি লিডার নির্বাচন: ভোট চলছে', body: 'Three approved candidates. One person, one vote. Voting closes in 7 days.', source: 'admin', pinned: true, publishedAt: ctx.ago(3) },
    { title: 'Façade mock-up viewing for investors', titleBn: 'বিনিয়োগকারীদের জন্য ফাসাড মক-আপ প্রদর্শন', body: 'The full-size façade panel is installed at the sales lounge for viewing this month.', source: 'property_management', propertyId: 'p-suites-a', pinned: false, publishedAt: ctx.ago(21) },
    { title: 'Road diversion at the 60 ft road junction', titleBn: '৬০ ফুট সড়ক সংযোগে পথ পরিবর্তন', body: 'Heavy vehicles use the north gate until the culvert repair completes.', source: 'maintenance', pinned: false, publishedAt: ctx.ago(27) },
    { title: 'Updated floor plans: podium levels 2-4', titleBn: 'হালনাগাদ ফ্লোর প্ল্যান: পোডিয়াম লেভেল ২-৪', body: 'Revised retail layouts after tenant feedback. See Documents.', source: 'property_management', propertyId: 'p-retail', pinned: false, publishedAt: ctx.ago(33) },
    { title: 'Phase 2 pre-consultation with RAJUK', titleBn: 'রাজউকের সাথে ফেজ ২ প্রাক-পরামর্শ', body: 'Concept plan submitted. We will publish the feedback summary when received.', source: 'property_management', propertyId: 'p-residences-2', pinned: false, publishedAt: ctx.ago(40) },
    { title: 'Scheduled: fire drill at the site offices', titleBn: 'নির্ধারিত: সাইট অফিসে অগ্নি মহড়া', body: 'A full drill is scheduled for next week; no impact on investors.', source: 'maintenance', pinned: false, publishedAt: addDays(ctx.nowIso, 6), scheduledFor: addDays(ctx.nowIso, 6) },
  ];
  for (const n of noticeSpecs) state.notices[id('ntc')] = { id: '', ...n };
  for (const [k, n] of Object.entries(state.notices)) n.id = k;

  // news: 40 items over the last 14 days
  const lines = rng.sample(NEWS_POOL, 40);
  state.news = lines
    .map((l, i): NewsItem => ({
      id: id('news'),
      text: l.en,
      textBn: l.bn,
      source: l.source,
      propertyId: rng.chance(0.5) ? rng.pick(PROPERTY_SPECS).id : undefined,
      at: ctx.ago((i / 40) * 14, 6),
      importance: l.importance ?? 'normal',
    }))
    .sort((a, b) => b.at.localeCompare(a.at));

  // polls
  const voters1 = rng.sample(approved, 240).map((u) => u.id);
  const voters2 = rng.sample(approved, 150).map((u) => u.id);
  const poll1: Poll = {
    id: 'poll-1',
    question: 'Which weekend slot works best for investor site visits?',
    options: [
      { id: 'o1', text: 'Friday morning', votes: 96 },
      { id: 'o2', text: 'Saturday morning', votes: 104 },
      { id: 'o3', text: 'Saturday afternoon', votes: 40 },
    ],
    closesAt: addDays(ctx.nowIso, 5),
    votedUserIds: voters1,
  };
  const poll2: Poll = {
    id: 'poll-2',
    question: 'Which amenity should the podium prioritise at opening?',
    options: [
      { id: 'o1', text: 'Prayer room', votes: 58 },
      { id: 'o2', text: 'Kids zone', votes: 47 },
      { id: 'o3', text: 'Co-working lounge', votes: 29 },
      { id: 'o4', text: 'Pharmacy and clinic', votes: 16 },
    ],
    closesAt: addDays(ctx.nowIso, 12),
    votedUserIds: voters2,
  };
  state.polls[poll1.id] = poll1;
  state.polls[poll2.id] = poll2;

  // election in voting state, 3 approved candidates + 1 awaiting approval
  const longHolders = approved.filter((u) => u.createdAt < ctx.ago(120) && u.id !== DEMO_IDS.investor);
  const cands = rng.sample(longHolders, 4);
  const voted = rng.sample(approved, 180).map((u) => u.id);
  const election: Election = {
    id: 'election-2026',
    title: 'Community Leader Election 2026-27',
    nominationsOpenAt: ctx.ago(21),
    votingOpensAt: ctx.ago(3),
    votingClosesAt: addDays(ctx.nowIso, 4),
    candidates: [
      { userId: cands[0].id, statement: 'Monthly open Q&A with management and a published issue tracker for every property channel.', nominations: 23, approved: true, votes: 74 },
      { userId: cands[1].id, statement: 'Transparent service-charge reporting and quarterly site walks for shareholders.', nominations: 18, approved: true, votes: 61 },
      { userId: cands[2].id, statement: 'Focus on NRB members: evening calls, English and Bangla minutes, clear buy-back communication.', nominations: 14, approved: true, votes: 45 },
      { userId: cands[3].id, statement: 'Better signage and parking plan for the retail podium opening.', nominations: 6, approved: false, votes: 0 },
    ],
    votedUserIds: voted,
    status: 'voting',
  };
  state.elections[election.id] = election;
}

function buildLeads(ctx: Ctx): void {
  const { rng, state, id } = ctx;
  const sources: LeadSource[] = ['listing', 'listing', 'chatbot', 'chatbot', 'voice', 'landing_form', 'landing_form', 'brochure', 'callback', 'whatsapp', 'manual'];
  const stages: LeadStage[] = ['new', 'new', 'new', 'contacted', 'contacted', 'qualified', 'registered', 'invested', 'lost'];
  const supportIds = [...ctx.staffIds.support, ...ctx.staffIds.super_admin];
  const used = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const gender = rng.chance(0.55) ? 'm' : 'f';
    const name = `${rng.pick(gender === 'm' ? MALE_FIRST : FEMALE_FIRST)[0]} ${rng.pick(SURNAMES)[0]}`;
    const source = rng.pick(sources);
    const stage = rng.pick(stages);
    const createdAt = ctx.ago(rng.float(0, 30), 12);
    const nrb = rng.chance(0.25);
    const lead: Lead = {
      id: id('lead'),
      name,
      phone: nrb ? `+44${rng.int(7000000000, 7999999999)}` : makePhone(rng, used),
      email: rng.chance(0.6) ? `${name.toLowerCase().replace(' ', '.')}@${rng.pick(EMAIL_DOMAINS)}` : undefined,
      interest: rng.pick(LEAD_INTERESTS),
      budgetBand: rng.pick(LEAD_BUDGETS),
      preferredTime: rng.pick(['Morning', 'Afternoon', 'Evening', 'Weekend', 'Evening (UK time)']),
      propertyId: rng.chance(0.7) ? rng.pick(PROPERTY_SPECS).id : undefined,
      source,
      utm: rng.chance(0.75) ? { source: rng.pick(UTM_SOURCES), medium: rng.pick(['cpc', 'social', 'organic', 'qr', 'referral', 'email']), campaign: rng.pick(UTM_CAMPAIGNS), ref: rng.chance(0.2) ? 'RAHIM2026' : undefined } : undefined,
      stage,
      assigneeId: stage === 'new' && rng.chance(0.5) ? undefined : rng.pick(supportIds),
      transcript:
        source === 'chatbot'
          ? `Visitor: What is the minimum investment?\nAssistant: Shares start from ৳5,000 in the Restaurant & Café asset and ৳12,500 for Tower A suites; minimum ${rng.int(2, 5)} shares.\nVisitor: When can I sell?\nAssistant: After 12 months with no penalty, or after 90 days with a 5% / 2.5% early-exit penalty. Buy-back windows run 1-15 May and 1-15 November.\nVisitor: Can someone call me?\nAssistant: Yes, please share your number and a preferred time.`
          : source === 'voice'
            ? `[Voice call, 3m 12s] Caller asked about NRB payment routes (NRTA), buy-back windows and whether Phase 2 pricing is fixed before approvals. Requested a callback in the ${rng.pick(['evening', 'morning'])}.`
            : undefined,
      followUps:
        stage === 'new'
          ? []
          : [
              { at: addDays(createdAt, 1), by: rng.pick(supportIds), note: rng.pick(['Called, interested in Tower A, sending brochure.', 'WhatsApp sent with calculator link.', 'No answer, retry tomorrow.', 'Wants a site visit on Saturday.']), nextAt: addDays(createdAt, 4) },
              ...(stage === 'qualified' || stage === 'registered' || stage === 'invested' ? [{ at: addDays(createdAt, 4), by: rng.pick(supportIds), note: 'Qualified: budget confirmed, KYC documents ready.' }] : []),
            ],
      createdAt,
    };
    state.leads[lead.id] = lead;
  }
}

function buildMisc(ctx: Ctx, plans: UserPlan[]): void {
  const { rng, state, id } = ctx;
  const approved = plans.map((p) => p.user).filter((u) => u.kyc.status === 'approved');

  // templates
  for (const t of TEMPLATE_SPECS) {
    const tid = `tpl-${t.key}-${t.channel}`;
    state.templates[tid] = { id: tid, key: t.key, channel: t.channel, subject: t.subject, body: t.body, bodyBn: t.bodyBn };
  }

  // notification log: recent events for a sample of users, plus a rich set for Rahim
  const logs: NotificationLog[] = [];
  const pushLog = (userId: ID, key: string, vars: Record<string, string>, at: ISODate, read = true) => {
    const user = state.users[userId];
    for (const ch of ['in_app', 'email', 'sms'] as const) {
      if (ch === 'email' && !user.notificationPrefs.email) continue;
      if (ch === 'sms' && !user.notificationPrefs.sms) continue;
      const tpl = state.templates[`tpl-${key}-${ch}`];
      if (!tpl) continue;
      const render = (s: string) => s.replace(/{{\s*(\w+)\s*}}/g, (_, k: string) => vars[k] ?? (k === 'name' ? user.name : ''));
      logs.push({ id: id('nl'), userId, channel: ch, templateKey: key, subject: tpl.subject ? render(tpl.subject) : undefined, body: render(tpl.body), sentAt: at, status: ch === 'sms' && rng.chance(0.03) ? 'failed' : 'sent', read: ch === 'in_app' ? read : true });
    }
  };
  const rahimOrders = Object.values(state.orders).filter((o) => o.userId === DEMO_IDS.investor && o.status === 'confirmed');
  pushLog(DEMO_IDS.investor, 'welcome', { referralCode: 'RAHIM2026' }, ctx.ago(420));
  pushLog(DEMO_IDS.investor, 'kyc_submitted', { date: '—' }, ctx.ago(420, -3));
  pushLog(DEMO_IDS.investor, 'kyc_approved', { level: '2' }, ctx.ago(419));
  for (const o of rahimOrders) {
    const p = state.payments[o.paymentId!];
    const prop = state.properties[o.lines[0].propertyId];
    pushLog(DEMO_IDS.investor, 'payment_received', { amount: `৳${o.total.toLocaleString('en-IN')}`, method: p?.method ?? 'bank_transfer', orderId: o.id }, p?.submittedAt ?? o.createdAt);
    pushLog(DEMO_IDS.investor, 'payment_verified', { amount: `৳${o.total.toLocaleString('en-IN')}`, orderId: o.id }, o.updatedAt);
    pushLog(DEMO_IDS.investor, 'order_confirmed', { orderId: o.id, shares: String(o.lines[0].shares), property: prop.name, maturesAt: maturityDate(o.updatedAt).slice(0, 10) }, o.updatedAt);
  }
  pushLog(DEMO_IDS.investor, 'referral_qualified', { invitee: 'A. Khan', amount: '৳3,200' }, ctx.ago(40));
  pushLog(DEMO_IDS.investor, 'maturity_reminder', { shares: '12', property: state.properties['p-suites-a'].name, maturesAt: maturityDate(ctx.ago(200)).slice(0, 10) }, ctx.ago(6), false);
  pushLog(DEMO_IDS.investor, 'report_ready', { reportName: 'portfolio statement', period: 'last quarter' }, ctx.ago(4), false);
  pushLog(DEMO_IDS.investor, 'notice_published', { title: 'Buy-back window: 1-15 November', body: 'Sell-back requests placed between 1 and 15 November are settled in the window batch.' }, ctx.ago(5), false);
  pushLog(DEMO_IDS.owner, 'welcome', { referralCode: 'NASRIN2026' }, ctx.ago(380));
  pushLog(DEMO_IDS.owner, 'kyc_approved', { level: '2' }, ctx.ago(379));
  pushLog(DEMO_IDS.owner, 'notice_published', { title: 'শুধুমাত্র কোম্পানির দাপ্তরিক ব্যাংক হিসাবে অর্থ প্রদান প্রসঙ্গে', body: 'নোটিশ বোর্ডে বিস্তারিত দেখুন।' }, ctx.ago(4), false);
  for (const u of rng.sample(approved, 80)) {
    pushLog(u.id, 'kyc_approved', { level: String(u.kyc.level) }, u.kyc.reviewedAt ?? u.createdAt);
    if (rng.chance(0.5)) pushLog(u.id, 'notice_published', { title: 'Buy-back window: 1-15 November', body: 'See the notice board.' }, ctx.ago(5), rng.chance(0.5));
  }
  state.notifications = logs.sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  // reports
  const reportSpecs: { userId?: ID; kind: Report['kind']; daysAgo: number; format: Report['format'] }[] = [
    { userId: DEMO_IDS.investor, kind: 'portfolio_statement', daysAgo: 4, format: 'pdf' },
    { userId: DEMO_IDS.investor, kind: 'trade_history', daysAgo: 30, format: 'csv' },
    { userId: DEMO_IDS.investor, kind: 'tax_summary', daysAgo: 95, format: 'pdf' },
    { userId: DEMO_IDS.investor, kind: 'appreciation', daysAgo: 60, format: 'pdf' },
    { userId: DEMO_IDS.owner, kind: 'owner_statement', daysAgo: 10, format: 'pdf' },
    { userId: DEMO_IDS.owner, kind: 'portfolio_statement', daysAgo: 35, format: 'pdf' },
    { kind: 'admin_monthly', daysAgo: 18, format: 'pdf' },
    { kind: 'admin_monthly', daysAgo: 48, format: 'pdf' },
    { kind: 'admin_monthly', daysAgo: 78, format: 'csv' },
  ];
  for (const u of rng.sample(approved, 6)) reportSpecs.push({ userId: u.id, kind: 'portfolio_statement', daysAgo: rng.int(5, 90), format: 'pdf' });
  for (const r of reportSpecs) {
    const generatedAt = ctx.ago(r.daysAgo);
    const periodTo = generatedAt;
    const periodFrom = addDays(generatedAt, r.kind === 'tax_summary' ? -365 : -90);
    const rid = id('rpt');
    state.reports[rid] = { id: rid, userId: r.userId, kind: r.kind, periodFrom, periodTo, generatedAt, format: r.format, deliveredEmail: true, deliveredSms: !!r.userId, summary: r.kind === 'admin_monthly' ? 'Subscriptions rose month on month, led by Tower A; verification queue cleared within SLA on 26 of 30 days.' : undefined };
  }

  // tickets
  for (let i = 0; i < 25; i++) {
    const u = i === 0 ? state.users[DEMO_IDS.investor] : i === 1 ? state.users[DEMO_IDS.owner] : rng.pick(approved);
    const createdAt = ctx.ago(rng.float(0, 45), 10);
    const status: SupportTicket['status'] = rng.weighted([['open', 35], ['pending', 25], ['closed', 40]]);
    const subject = TICKET_SUBJECTS[i % TICKET_SUBJECTS.length];
    const ticket: SupportTicket = {
      id: id('tkt'),
      userId: u.id,
      subject,
      status,
      messages: [
        { by: u.id, at: createdAt, text: `${subject}. Could you help?` },
        ...(status !== 'open' ? [{ by: ctx.staffIds.support[0], at: addDays(createdAt, 0.2), text: 'Thanks for reaching out. We are looking into this and will update you shortly.' }] : []),
        ...(status === 'closed' ? [{ by: ctx.staffIds.support[0], at: addDays(createdAt, 1), text: 'This is resolved. Please reply if anything else is needed.' }] : []),
      ],
      createdAt,
    };
    state.tickets[ticket.id] = ticket;
  }

  // audit log: representative admin actions
  const audit: AuditEntry[] = [];
  const add = (at: ISODate, actorId: ID, action: string, targetType: string, targetId: ID, extra?: Partial<AuditEntry>) => {
    audit.push({ id: id('aud'), at, actorId, actorRole: state.staff[actorId]?.adminRole ?? 'admin', action, targetType, targetId, ...extra });
  };
  add('2025-07-01T04:00:00.000Z', DEMO_IDS.superAdmin, 'rules.publish', 'share_rules', 'v1', { after: { version: 1 }, note: 'Initial share rules.' });
  add('2025-07-01T04:05:00.000Z', DEMO_IDS.superAdmin, 'affiliate_rules.publish', 'affiliate_rules', 'v1', { after: { version: 1 } });
  for (const u of rng.sample(approved.filter((x) => x.kyc.reviewerId), 50)) add(u.kyc.reviewedAt!, u.kyc.reviewerId!, 'kyc.approve', 'user', u.id);
  for (const u of plans.map((p) => p.user).filter((x) => x.kyc.status === 'needs_changes' || x.kyc.status === 'rejected')) add(u.kyc.reviewedAt ?? u.createdAt, u.kyc.reviewerId ?? DEMO_IDS.compliance, u.kyc.status === 'rejected' ? 'kyc.reject' : 'kyc.needs_changes', 'user', u.id, { note: u.kyc.reviewNote });
  const verifiedPayments = Object.values(state.payments).filter((p) => p.status === 'verified' && p.verifiedAt);
  for (const p of rng.sample(verifiedPayments, 50)) {
    add(p.verifiedAt!, p.verifiedBy!, 'payment.verify', 'payment', p.id, { after: { amount: p.amount, method: p.method } });
    if (p.checkedBy) add(addDays(p.verifiedAt!, 0.02), p.checkedBy, 'payment.check', 'payment', p.id, { note: 'Maker-checker confirmation.' });
  }
  for (const prop of Object.values(state.properties)) {
    for (let k = 0; k < 2; k++) {
      const idx = rng.int(10, 85);
      const pt = state.priceHistory[prop.id][idx];
      const prev = state.priceHistory[prop.id][idx - 1] ?? pt;
      add(pt.date, DEMO_IDS.finance, 'pricing.set', 'property', prop.id, { before: { sell: prev.sell, buyBack: prev.buyBack }, after: { sell: pt.sell, buyBack: pt.buyBack }, note: 'Scheduled price review.' });
    }
    add(ctx.ago(rng.int(5, 60)), DEMO_IDS.propertyManager, 'milestone.update', 'property', prop.id, { note: 'Monthly progress update with site photos.' });
  }
  for (const n of Object.values(state.notices)) add(n.publishedAt, n.source === 'maintenance' ? DEMO_IDS.propertyManager : DEMO_IDS.moderator, 'notice.publish', 'notice', n.id);
  for (const r of Object.values(state.referrals).filter((x) => x.status === 'flagged')) add(ctx.ago(rng.int(1, 30)), DEMO_IDS.compliance, 'affiliate.flag', 'referral', r.id, { note: r.fraudFlags.join(', ') });
  for (const po of Object.values(state.payouts).filter((x) => x.status === 'paid')) add(addDays(po.requestedAt, 3), DEMO_IDS.finance, 'payout.paid', 'payout', po.id, { after: { amount: po.amount } });
  state.audit = audit.sort((a, b) => b.at.localeCompare(a.at));
}

// ---------- entry ----------

export function seedState(options: SeedOptions = {}): PlatformState {
  const seed = options.seed ?? DEFAULT_SEED;
  const now = floorToHour(options.now ?? new Date());
  const rng = mulberry32(seed);
  const id = createIdFactory('s');
  const nowMs = now.getTime();
  const state: PlatformState = {
    schemaVersion: SCHEMA_VERSION,
    seed,
    settings: structuredClone(DEFAULT_SETTINGS),
    users: {},
    properties: {},
    priceHistory: {},
    shareRules: [DEFAULT_SHARE_RULES],
    affiliateRules: [DEFAULT_AFFILIATE_RULES],
    lots: {},
    orders: {},
    payments: {},
    paymentConfirmations: {},
    trades: [],
    purchases: {},
    units: {},
    ownedUnits: {},
    referrals: {},
    payouts: {},
    posts: {},
    notices: {},
    news: [],
    polls: {},
    elections: {},
    leads: {},
    templates: {},
    notifications: [],
    reports: {},
    audit: [],
    tickets: {},
    staff: {},
  };
  const ctx: Ctx = {
    rng,
    id,
    nowMs,
    nowIso: now.toISOString(),
    ago: (days, jitterHours = 0) => new Date(nowMs - days * DAY_MS - (jitterHours ? rng.float(0, jitterHours) * 3_600_000 : 0)).toISOString(),
    state,
    specs: {},
    staffIds: { super_admin: [], compliance: [], finance: [], property_manager: [], community_moderator: [], support: [] },
  };

  buildStaff(ctx);
  buildProperties(ctx);
  const plans = buildUsers(ctx);
  buildReferrals(ctx, plans);
  buildHoldings(ctx, plans);
  buildPurchases(ctx, plans);
  buildManualReceipts(ctx);
  state.units = deriveAllUnits(state);
  buildCommunity(ctx, plans);
  buildLeads(ctx);
  buildMisc(ctx, plans);
  buildPaymentConfirmations(ctx);
  return state;
}

/**
 * Manual bank-transfer payments for the reconciliation demo: 20 receipt screenshots
 * uploaded by investors, all awaiting verification. Five share one payer name and one
 * exact timestamp, two of those come from the same account (one investor, two transfers);
 * only the transaction id tells them apart. Data in manualReceipts.ts, images in
 * public/uploads/receipts/.
 */
function buildManualReceipts(ctx: Ctx): void {
  const { rng, state, id } = ctx;
  const property = Object.values(state.properties).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name))[0];
  if (!property) return;
  const byAccount = new Map<string, User>();
  for (const r of MANUAL_RECEIPTS) {
    let user = byAccount.get(r.fromAccount);
    if (!user) {
      const createdAt = ctx.ago(rng.int(5, 90), 12);
      user = {
        id: id('u'),
        role: 'investor',
        name: r.name,
        nameBn: r.nameBn,
        email: `${r.name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}${r.no}@gmail.com`,
        phone: r.phone,
        country: 'BD',
        isNrb: false,
        lang: rng.chance(0.5) ? 'bn' : 'en',
        currency: 'BDT',
        createdAt,
        approvedAt: addDays(createdAt, 1),
        registrationStatus: 'approved',
        kyc: buildKyc(ctx, 'approved', createdAt, false, r.name),
        referralCode: referralCodeFor(rng, r.name),
        twoFactor: false,
        leaderboardOptOut: false,
        notificationPrefs: { inApp: true, email: true, sms: true },
      };
      state.users[user.id] = user;
      byAccount.set(r.fromAccount, user);
    }
    const at = new Date(r.at).toISOString();
    const order: Order = {
      id: id('ord'),
      userId: user.id,
      side: 'buy',
      lines: [{ propertyId: property.id, shares: 1, unitPrice: r.amount }],
      subtotal: r.amount,
      fees: 0,
      penalties: 0,
      total: r.amount,
      status: 'verifying',
      createdAt: new Date(new Date(at).getTime() - rng.int(10, 120) * 60_000).toISOString(),
      updatedAt: at,
    };
    const payment: Payment = {
      id: id('pay'),
      orderId: order.id,
      userId: user.id,
      method: 'bank_transfer',
      amount: r.amount,
      reference: r.trxId,
      slipDataUrl: r.image,
      status: 'awaiting_verification',
      submittedAt: new Date(new Date(at).getTime() + rng.int(3, 40) * 60_000).toISOString(),
      note: 'Receipt screenshot uploaded by the investor; match against the collection account statement.',
    };
    order.paymentId = payment.id;
    state.orders[order.id] = order;
    state.payments[payment.id] = payment;
  }
}

/** Demo bank-statement / receipt image as an SVG data URL (no real bank data). */
function demoDocSvg(kind: 'statement' | 'receipt', bank: string, txn: string, amount: number, date: string, payer: string): string {
  const amt = `BDT ${amount.toLocaleString('en-IN')}.00`;
  const d = date.slice(0, 10);
  const title = kind === 'statement' ? `${bank}: Account statement (DEMO)` : `Payment receipt (DEMO)`;
  const rows = kind === 'statement'
    ? `<text x="24" y="118" font-size="12" fill="#5b6b70">Date</text><text x="120" y="118" font-size="12" fill="#5b6b70">Description</text><text x="420" y="118" font-size="12" fill="#5b6b70">Credit</text>
       <line x1="24" y1="126" x2="556" y2="126" stroke="#d9d2c3"/>
       <text x="24" y="150" font-size="12">${d}</text><text x="120" y="150" font-size="12">Transfer from ${payer}</text><text x="420" y="150" font-size="12" font-weight="700">${amt}</text>
       <text x="120" y="168" font-size="11" fill="#5b6b70">Txn ID ${txn}</text>`
    : `<text x="24" y="124" font-size="13">Received from: ${payer}</text><text x="24" y="148" font-size="13">Amount: <tspan font-weight="700">${amt}</tspan></text>
       <text x="24" y="172" font-size="13">Transaction ID: ${txn}</text><text x="24" y="196" font-size="13">Bank: ${bank} · Date: ${d}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="240" font-family="Helvetica, Arial, sans-serif"><rect width="580" height="240" fill="#fffdf8" stroke="#173a43"/><rect width="580" height="44" fill="#173a43"/><text x="24" y="28" font-size="15" fill="#fff" font-weight="700">${title}</text><text x="24" y="76" font-size="12" fill="#5b6b70">Lakeside Pavilion Ltd · A/C 1501-2034-5678-901</text>${rows}<text x="24" y="226" font-size="10" fill="#b8924a">Illustrative demo document for the preview only</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildPaymentConfirmations(ctx: Ctx): void {
  const { state } = ctx;
  const finance = DEMO_IDS.finance;
  const superAdmin = DEMO_IDS.superAdmin;
  // first properties in the Share pricing list, so the demo rows show on open
  const [p1, p2] = Object.values(state.properties).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name)).map((p) => p.id);
  const specs: { propertyId: string; payer: string; amount: number; txn: string; bank: string; receipt: string; ago: number; status: PaymentConfirmation['status']; note?: string; reviewNote?: string }[] = [
    { propertyId: p1, payer: 'Rahim Uddin', amount: 495_000, txn: 'BRAC-FT-26104417', bank: 'BRAC Bank PLC', receipt: 'RCPT-24117', ago: 0.3, status: 'pending_super_admin', note: 'Full share payment by BEFTN.' },
    { propertyId: p1, payer: 'Shirin Akter', amount: 125_000, txn: 'DBBL-NP-77310582', bank: 'Dutch-Bangla Bank PLC', receipt: 'RCPT-24112', ago: 1.2, status: 'pending_super_admin' },
    { propertyId: p1, payer: 'Kamal Hossain', amount: 990_000, txn: 'CITY-RT-55018234', bank: 'The City Bank PLC', receipt: 'RCPT-24098', ago: 3, status: 'verified', reviewNote: 'Amount, statement credit, transaction ID and receipt match.' },
    { propertyId: p1, payer: 'Tanvir Ahmed', amount: 250_000, txn: 'EBL-FT-90321177', bank: 'Eastern Bank PLC', receipt: 'RCPT-24090', ago: 4, status: 'not_verified', reviewNote: 'Statement shows BDT 205,000, not 250,000. Please check with management and the investor.' },
    { propertyId: p2 ?? p1, payer: 'Nasrin Sultana', amount: 60_000, txn: 'BRAC-FT-26101932', bank: 'BRAC Bank PLC', receipt: 'RCPT-24085', ago: 2, status: 'pending_super_admin' },
  ];
  state.paymentConfirmations = {};
  for (const sp of specs) {
    if (!state.properties[sp.propertyId]) continue;
    const id = ctx.id('pcf');
    const at = ctx.ago(sp.ago);
    const stmtAmount = sp.status === 'not_verified' ? 205_000 : sp.amount;
    const reviewed = sp.status !== 'pending_super_admin';
    const reviewedAt = reviewed ? ctx.ago(sp.ago - 0.5) : undefined;
    const allMatch = sp.status === 'verified';
    state.paymentConfirmations[id] = {
      id,
      propertyId: sp.propertyId,
      payerName: sp.payer,
      amount: sp.amount,
      transactionId: sp.txn,
      bankName: sp.bank,
      receiptNo: sp.receipt,
      receiptDate: at,
      statement: { name: `statement-${sp.txn}.svg`, dataUrl: demoDocSvg('statement', sp.bank, sp.txn, stmtAmount, at, sp.payer) },
      receipt: { name: `${sp.receipt}.svg`, dataUrl: demoDocSvg('receipt', sp.bank, sp.txn, sp.amount, at, sp.payer) },
      financeNote: sp.note,
      status: sp.status,
      submittedBy: finance,
      submittedAt: at,
      reviewedBy: reviewed ? superAdmin : undefined,
      reviewedAt,
      reviewNote: sp.reviewNote,
      checks: reviewed ? { amount: allMatch, statement: allMatch, transactionId: true, receipt: true } : undefined,
      history: [
        { at, actorId: finance, action: 'submitted', note: sp.note },
        ...(reviewed && reviewedAt ? [{ at: reviewedAt, actorId: superAdmin, action: sp.status as 'verified' | 'not_verified', note: sp.reviewNote }] : []),
      ],
    };
  }
}

/** Counts per collection, handy for the check script and the admin "data" page. */
export function stateCounts(state: PlatformState): Record<string, number> {
  const c = (o: Record<string, unknown> | unknown[]) => (Array.isArray(o) ? o.length : Object.keys(o).length);
  return {
    users: c(state.users),
    staff: c(state.staff),
    properties: c(state.properties),
    pricePoints: Object.values(state.priceHistory).reduce((a, s) => a + s.length, 0),
    lots: c(state.lots),
    orders: c(state.orders),
    payments: c(state.payments),
    trades: c(state.trades),
    purchases: c(state.purchases),
    units: c(state.units ?? {}),
    ownedUnits: c(state.ownedUnits),
    referrals: c(state.referrals),
    payouts: c(state.payouts),
    posts: c(state.posts),
    notices: c(state.notices),
    news: c(state.news),
    polls: c(state.polls),
    elections: c(state.elections),
    leads: c(state.leads),
    templates: c(state.templates),
    notifications: c(state.notifications),
    reports: c(state.reports),
    audit: c(state.audit),
    tickets: c(state.tickets),
  };
}
