// Shared domain contract for the Lakeside Pavilion platform (portal + admin).
// Every agent builds against these types. Add fields, never rename without updating all users.

export type ID = string;
export type ISODate = string; // 2026-10-19T08:00:00.000Z
export type Money = number; // BDT, integer taka
export type Lang = 'en' | 'bn';
export type Currency = 'BDT' | 'USD';

// ---------- Users & roles ----------
export type UserRole = 'investor' | 'owner' | 'admin';
export type AdminRole =
  | 'super_admin'
  | 'compliance'
  | 'finance'
  | 'property_manager'
  | 'community_moderator'
  | 'support';

export type KycStatus = 'draft' | 'submitted' | 'under_review' | 'needs_changes' | 'approved' | 'rejected';
export type KycLevel = 0 | 1 | 2; // 0 none, 1 simplified (mobile+NID), 2 full

export interface Address {
  line1: string;
  division: string;
  district: string;
  upazila: string;
  postcode?: string;
  country: string; // 'BD' default
}

export interface Nominee {
  name: string;
  relation: string;
  nid: string;
  sharePct: number; // 0-100
  phone?: string;
}

export interface PayoutAccount {
  type: 'bank' | 'bkash' | 'nagad' | 'rocket' | 'upay';
  accountName: string;
  accountNumber: string;
  bankName?: string;
  branch?: string;
  routingNumber?: string;
}

export interface KycDocument {
  id: ID;
  kind: 'nid_front' | 'nid_back' | 'passport' | 'selfie' | 'address_proof' | 'tin' | 'income_proof' | 'other';
  fileName: string;
  dataUrl?: string; // small preview, optional
  uploadedAt: ISODate;
  status: 'pending' | 'accepted' | 'rejected';
  note?: string;
  /** E-signature records (note 'e-signature'): who signed, the typed name, and the signed document id. */
  signedBy?: ID;
  signedName?: string;
  documentId?: string;
}

export interface KycProfile {
  level: KycLevel;
  status: KycStatus;
  submittedAt?: ISODate;
  reviewedAt?: ISODate;
  reviewerId?: ID;
  reviewNote?: string;
  idType: 'nid' | 'passport';
  idNumber?: string;
  dateOfBirth?: ISODate;
  address?: Address;
  occupation?: string;
  incomeBand?: '<25k' | '25-50k' | '50-100k' | '100-250k' | '250k+';
  sourceOfFunds?: string;
  tin?: string;
  pep: boolean; // politically exposed person
  riskScore?: number; // 1-10 from questionnaire
  /** Raw questionnaire answers (option score per question, wizard order). */
  riskAnswers?: number[];
  /** Primary nominee (kept for compatibility; mirrors nominees[0]). */
  nominee?: Nominee;
  /** All nominees (shares total 100). Preferred over `nominee`. */
  nominees?: Nominee[];
  payout?: PayoutAccount;
  documents: KycDocument[];
  termsSignedAt?: ISODate;
}

export interface User {
  id: ID;
  role: UserRole;
  adminRole?: AdminRole;
  name: string;
  nameBn?: string;
  email: string;
  phone: string; // +8801XXXXXXXXX
  avatarUrl?: string;
  country: string;
  isNrb: boolean; // non-resident Bangladeshi
  lang: Lang;
  currency: Currency;
  createdAt: ISODate;
  approvedAt?: ISODate; // admin registration approval
  registrationStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  kyc: KycProfile;
  referralCode: string;
  referredBy?: ID;
  twoFactor: boolean;
  leaderboardOptOut: boolean;
  notificationPrefs: { inApp: boolean; email: boolean; sms: boolean };
  /** Notice-board items this user has opened (per-user read state). */
  readNoticeIds?: ID[];
  /** How the account was acquired: referral code and UTM tags read from the /register URL (landing links). */
  acquisition?: { ref?: string; utm?: UtmTags; landedAt?: ISODate };
}

/** UTM tags carried from the landing site (also stored on leads). */
export interface UtmTags {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  /** Referral code found in the landing URL (`?ref=`). */
  ref?: string;
}

// ---------- Properties ----------
export type PropertyType = 'suite' | 'apartment' | 'retail' | 'restaurant' | 'gym' | 'pool' | 'lobby' | 'conference';
export type PropertyStatus = 'planning' | 'under_construction' | 'operational' | 'sold_out';

export interface Milestone {
  id: ID;
  name: string; // Excavation, Basements, Podium slabs, Tower floors, Façade, MEP, Interiors, Landscape, Handover
  weightPct: number;
  progressPct: number; // 0-100 within this milestone
  startedAt?: ISODate;
  completedAt?: ISODate;
  photos: { url: string; caption: string; takenAt: ISODate }[];
}

export interface PropertyDocument {
  id: ID;
  title: string;
  kind: 'brochure' | 'floor_plan' | 'approval' | 'valuation' | 'legal' | 'report' | 'other';
  url: string;
  sizeKb: number;
  publishedAt: ISODate;
  public: boolean;
}

export interface Property {
  id: ID;
  slug: string;
  name: string;
  nameBn?: string;
  type: PropertyType;
  status: PropertyStatus;
  headline: string;
  description: string;
  location: { label: string; lat: number; lng: number; travelTimes: { to: string; minutes: number }[] };
  images: string[]; // hero first
  viewer: { unit: string; vrAvailable: boolean }; // ?unit= for 3D viewer
  totalShares: number;
  sharesAvailable: number;
  sharePrice: Money; // management sell price today
  buyBackPrice: Money; // management buy-back price today
  minShares: number;
  maxSharesPerInvestor: number;
  valuation: Money;
  valuationDate: ISODate;
  areaSqft: number;
  floors?: string;
  amenities: string[];
  milestones: Milestone[];
  documents: PropertyDocument[];
  tradingFrozen: boolean;
  createdAt: ISODate;
}

export interface PricePoint {
  date: ISODate;
  sell: Money; // management sell price
  buyBack: Money;
}

// ---------- Rules ----------
export interface ShareRules {
  version: number;
  effectiveFrom: ISODate;
  maturityMonths: number; // 12
  minHoldDays: number; // 90 - no sale before unless hardship
  penaltyTiers: { fromDay: number; toDay: number; penaltyPct: number }[]; // 90-180: 5, 180-365: 2.5
  buyBackWindows: { month: number; days: [number, number] }[]; // May 1-15, Nov 1-15
  coolOffHours: number; // cancel a pending order within
  maxSharesPerInvestorPct: number;
  changedBy?: ID;
  note?: string;
}

export interface AffiliateRules {
  version: number;
  effectiveFrom: ISODate;
  inviterBonusPct: number; // % of invitee first purchase
  inviteeBonusPct: number;
  capPerReferral: Money;
  tiers: { minReferrals: number; name: string; bonusMultiplier: number }[];
  requiresKycApproved: boolean;
  clawbackOnEarlyExitDays: number;
}

// ---------- Holdings & trading ----------
export interface Lot {
  id: ID;
  userId: ID;
  propertyId: ID;
  shares: number;
  unitPrice: Money; // paid per share
  purchasedAt: ISODate;
  maturesAt: ISODate;
  status: 'active' | 'sold' | 'pending_sale';
  orderId: ID;
}

export type OrderSide = 'buy' | 'sell';
export type OrderStatus =
  | 'cart'
  | 'pending_payment'
  | 'verifying'
  | 'confirmed'
  | 'rejected'
  | 'cancelled';

export interface OrderLine {
  propertyId: ID;
  shares: number;
  unitPrice: Money;
  lotId?: ID; // for sells
  penaltyPct?: number;
  penaltyAmount?: Money;
}

export interface Order {
  id: ID;
  userId: ID;
  side: OrderSide;
  lines: OrderLine[];
  subtotal: Money;
  fees: Money;
  penalties: Money;
  total: Money;
  status: OrderStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  paymentId?: ID;
  adminNote?: string;
  approvedBy?: ID;
  hardshipOverride?: boolean;
}

export type PaymentMethod =
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'upay'
  | 'card'
  | 'netbanking'
  | 'bank_transfer'
  | 'deposit_slip'
  | 'pay_order'
  | 'cash_office';

export type PaymentStatus = 'awaiting_verification' | 'verified' | 'rejected' | 'refunded';

export interface Payment {
  id: ID;
  orderId: ID;
  userId: ID;
  method: PaymentMethod;
  amount: Money;
  reference?: string; // txn id
  slipDataUrl?: string;
  status: PaymentStatus;
  submittedAt: ISODate;
  verifiedAt?: ISODate;
  verifiedBy?: ID; // maker
  checkedBy?: ID; // checker above threshold
  note?: string;
}

// ---------- Two-stage payment confirmation (Share pricing) ----------
/** Accounts & Finance submit; only a Super Admin verification confirms the payment. */
export type PaymentConfirmationStatus = 'pending_super_admin' | 'verified' | 'not_verified';

export interface PaymentAttachment {
  name: string;
  dataUrl?: string;
  size?: number;
}

export interface PaymentConfirmationChecks {
  amount: boolean;
  statement: boolean;
  transactionId: boolean;
  receipt: boolean;
}

export interface PaymentConfirmation {
  id: ID;
  propertyId: ID;
  payerName: string;
  amount: Money;
  transactionId: string;
  bankName: string;
  receiptNo: string;
  receiptDate: ISODate;
  statement: PaymentAttachment;
  receipt?: PaymentAttachment;
  financeNote?: string;
  status: PaymentConfirmationStatus;
  submittedBy: ID;
  submittedAt: ISODate;
  reviewedBy?: ID;
  reviewedAt?: ISODate;
  reviewNote?: string;
  checks?: PaymentConfirmationChecks;
  history: { at: ISODate; actorId: ID; action: 'submitted' | 'resubmitted' | 'verified' | 'not_verified'; note?: string }[];
}

export interface Trade {
  // public feed item (anonymised)
  id: ID;
  propertyId: ID;
  side: OrderSide;
  shares: number;
  unitPrice: Money;
  at: ISODate;
  investorDisplay: string; // "R. Hasan", never amounts beyond this line
}

// ---------- Permanent purchase & paperwork ----------
export type PaperworkActor = 'buyer' | 'developer' | 'lawyer' | 'office';
export type StepStatus = 'not_started' | 'in_progress' | 'awaiting_buyer' | 'awaiting_admin' | 'done' | 'blocked';

export interface PaperworkStep {
  id: ID;
  order: number;
  title: string;
  titleBn?: string;
  description: string;
  actor: PaperworkActor;
  requiredDocuments: string[];
  fee?: Money;
  feeNote?: string;
  status: StepStatus;
  dueAt?: ISODate;
  completedAt?: ISODate;
  assigneeId?: ID;
  uploads: KycDocument[];
  notes: { by: ID; at: ISODate; text: string }[];
}

export interface PermanentPurchase {
  id: ID;
  userId: ID;
  propertyId: ID;
  unitLabel: string; // "Tower A, Level 12, Suite 1204"
  price: Money;
  paidToDate: Money;
  installments: { dueAt: ISODate; amount: Money; paidAt?: ISODate; paymentId?: ID }[];
  steps: PaperworkStep[];
  status: 'booked' | 'in_progress' | 'registered' | 'handed_over' | 'cancelled';
  handoverAt?: ISODate;
  createdAt: ISODate;
}

/** Unit inventory for outright purchase (managed from /admin/inventory). */
export type UnitStatus = 'available' | 'booked' | 'sold';

export interface Unit {
  id: ID;
  propertyId: ID;
  /** Stored label, same format as PermanentPurchase.unitLabel ("Tower A, Level 12, Suite 1204"). */
  label: string;
  tower?: string;
  level?: number;
  areaSqft: number;
  price: Money;
  status: UnitStatus;
  /** The purchase that booked / bought this unit. */
  purchaseId?: ID;
  view?: 'lake' | 'city' | 'garden';
}

export interface OwnedUnit {
  id: ID;
  userId: ID;
  propertyId: ID;
  unitLabel: string;
  purchaseId: ID;
  handoverStatus: 'pending' | 'scheduled' | 'done';
  serviceCharges: { id: ID; period: string; amount: Money; dueAt: ISODate; paidAt?: ISODate }[];
  maintenanceRequests: { id: ID; title: string; status: 'open' | 'in_progress' | 'closed'; createdAt: ISODate }[];
}

// ---------- Affiliate ----------
export interface Referral {
  id: ID;
  inviterId: ID;
  inviteeId: ID;
  createdAt: ISODate;
  inviteeKycApproved: boolean;
  firstPurchaseOrderId?: ID;
  bonusInviter?: Money;
  bonusInvitee?: Money;
  status: 'pending' | 'qualified' | 'paid' | 'clawed_back' | 'flagged';
  fraudFlags: ('self_referral' | 'shared_device' | 'shared_nid' | 'velocity')[];
  /** Set by affiliate.clawbackReferral: when and why the bonus was reversed, and the amount taken back from the inviter's ledger. */
  clawedBackAt?: ISODate;
  clawbackReason?: string;
  clawbackAmount?: Money;
}

export interface PayoutRequest {
  id: ID;
  userId: ID;
  amount: Money;
  requestedAt: ISODate;
  status: 'requested' | 'batched' | 'paid' | 'rejected';
  batchId?: ID;
}

// ---------- Community ----------
export interface Post {
  id: ID;
  channel: 'general' | ID; // property id channel
  authorId: ID;
  text: string;
  createdAt: ISODate;
  likes: number;
  /** Optional per-user like tracking so a like can be toggled. */
  likedBy?: ID[];
  replies: { id: ID; authorId: ID; text: string; createdAt: ISODate }[];
  hidden: boolean;
}

export interface Notice {
  id: ID;
  title: string;
  titleBn?: string;
  body: string;
  /** Bangla body; the portal shows it when the viewer's language is bn. */
  bodyBn?: string;
  source: 'maintenance' | 'property_management' | 'admin';
  propertyId?: ID;
  /** Memo number printed on the letterhead (notice board PDF). */
  refNo?: string;
  pinned: boolean;
  publishedAt: ISODate;
  scheduledFor?: ISODate;
  expiresAt?: ISODate;
}

export interface NewsItem {
  id: ID;
  text: string;
  textBn?: string;
  source: 'maintenance' | 'property_management' | 'market' | 'admin';
  propertyId?: ID;
  at: ISODate;
  importance: 'low' | 'normal' | 'high';
}

export interface Poll {
  id: ID;
  question: string;
  options: { id: ID; text: string; votes: number }[];
  closesAt: ISODate;
  votedUserIds: ID[];
}

export interface Election {
  id: ID;
  title: string;
  nominationsOpenAt: ISODate;
  votingOpensAt: ISODate;
  votingClosesAt: ISODate;
  candidates: { userId: ID; statement: string; nominations: number; approved: boolean; votes: number }[];
  votedUserIds: ID[];
  status: 'nominations' | 'voting' | 'closed';
  winnerId?: ID;
  termEndsAt?: ISODate;
}

// ---------- Leads, notifications, reports, audit ----------
export type LeadSource = 'listing' | 'chatbot' | 'voice' | 'landing_form' | 'brochure' | 'callback' | 'whatsapp' | 'manual';
export type LeadStage = 'new' | 'contacted' | 'qualified' | 'registered' | 'invested' | 'lost';

export interface Lead {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  interest: 'shares' | 'whole_unit' | 'both';
  budgetBand?: string;
  preferredTime?: string;
  propertyId?: ID;
  source: LeadSource;
  utm?: UtmTags;
  stage: LeadStage;
  assigneeId?: ID;
  transcript?: string;
  followUps: { at: ISODate; by: ID; note: string; nextAt?: ISODate }[];
  createdAt: ISODate;
  /** Language the lead used (chatbot / voice / form). */
  lang?: Lang;
}

export type NotificationChannel = 'in_app' | 'email' | 'sms';

export interface NotificationTemplate {
  id: ID;
  key: string; // report_ready, kyc_approved, payment_verified ...
  channel: NotificationChannel;
  subject?: string;
  body: string; // {{name}} placeholders
  bodyBn?: string;
}

export interface NotificationLog {
  id: ID;
  userId: ID;
  channel: NotificationChannel;
  templateKey: string;
  subject?: string;
  body: string;
  sentAt: ISODate;
  status: 'queued' | 'sent' | 'failed';
  read: boolean;
  /** Set on report_ready deliveries so the portal can show what was sent for a report. */
  reportId?: ID;
}

export type ReportKind = 'portfolio_statement' | 'tax_summary' | 'trade_history' | 'appreciation' | 'owner_statement' | 'admin_monthly';

export interface Report {
  id: ID;
  userId?: ID; // undefined for admin reports
  kind: ReportKind;
  periodFrom: ISODate;
  periodTo: ISODate;
  generatedAt: ISODate;
  format: 'pdf' | 'csv';
  url?: string; // blob url when generated client-side
  deliveredEmail: boolean;
  deliveredSms: boolean;
  summary?: string; // AI-drafted
}

export interface AuditEntry {
  id: ID;
  at: ISODate;
  actorId: ID;
  actorRole: AdminRole | UserRole;
  action: string; // kyc.approve, payment.verify, rules.update ...
  targetType: string;
  targetId: ID;
  before?: unknown;
  after?: unknown;
  note?: string;
}

export interface SupportTicket {
  id: ID;
  userId: ID;
  subject: string;
  status: 'open' | 'pending' | 'closed';
  messages: { by: ID; at: ISODate; text: string }[];
  createdAt: ISODate;
}

// ---------- Live event engine ----------
export type LiveEvent =
  | { type: 'price_tick'; propertyId: ID; sell: Money; buyBack: Money; at: ISODate }
  | { type: 'trade'; trade: Trade }
  | { type: 'news'; item: NewsItem }
  | { type: 'kyc_submitted'; userId: ID }
  | { type: 'payment_submitted'; paymentId: ID }
  | { type: 'notice'; notice: Notice }
  | { type: 'milestone'; propertyId: ID; milestoneId: ID; progressPct: number };

// ---------- Platform settings (admin-editable; every BD fee rate lives here) ----------
export interface PlatformSettings {
  /** Payments at or above this amount need a second admin (checker) to verify. */
  makerCheckerThreshold: Money; // default 500000
  /** 1 USD in BDT for the USD toggle. */
  usdRate: number; // default 122
  /** Platform fee on buy orders, percent of subtotal. */
  orderFeePct: number;
  /** Cash payments at or above this amount are flagged for reporting. */
  cashReportThreshold: Money; // default 1000000
  /** Permanent-purchase fee rates (percent of deed value), editable per PLAN 8.4. */
  purchaseFees: {
    stampDutyPct: number; // 1.5
    registrationFeePct: number; // 1
    localGovtTaxPct: number; // 2
    gainTaxPct: number; // seller side, informational
    rajukTransferPct: number; // 4 in RAJUK areas
    vatPct: number; // unverified, editable
  };
  /** Live engine defaults. */
  engine: { enabled: boolean; speed: number };
  /** Leaderboard controls. */
  leaderboard: { enabled: boolean; size: number; hiddenUserIds: ID[] };
  /** Support contact shown in the portal. */
  contact: { phone: string; whatsapp: string; email: string; officeAddress: string };
  /** Payee details per channel (admin-editable from /admin/settings). Optional for older snapshots; selectSettings() fills defaults. */
  paymentChannels?: PaymentChannelSettings;
  /** Sales office (cash payments, visits). Optional for older snapshots; selectSettings() fills defaults. */
  office?: OfficeSettings;
}

export interface MfsPayee {
  /** Account holder shown to the payer, e.g. "Lakeside Pavilion Ltd (Merchant)". */
  accountLabel: string;
  /** Wallet / merchant number. */
  number: string;
  /** USSD dial hint, e.g. "*247#". */
  ussd?: string;
  /** Per-transaction cap (BDT), informational. */
  maxPerTxn?: Money;
}

export interface BankPayee {
  accountName: string;
  accountNumber: string;
  bankName: string;
  branch: string;
  routingNumber: string;
  swift?: string;
}

export interface PaymentChannelSettings {
  bkash: MfsPayee;
  nagad: MfsPayee;
  rocket: MfsPayee;
  upay: MfsPayee;
  /** Account for BEFTN / NPSB / RTGS transfers and counter deposits. */
  bank: BankPayee;
  /** Short guidance per bank rail. */
  bankRails: { beftn: string; npsb: string; rtgs: string };
  /** Payee name printed on pay orders / cheques. */
  payOrderPayee: string;
  /** Typical verification time per channel, in hours. */
  etaHours: Record<PaymentMethod, number>;
}

export interface OfficeSettings {
  name: string;
  address: string;
  hours: { days: string; open: string; close: string };
  phone: string;
  whatsapp: string;
  email: string;
  mapsUrl?: string;
}

// ---------- Root persisted state ----------
export interface PlatformState {
  /** Optional so older snapshots still type-check; the data layer always fills it. */
  settings?: PlatformSettings;
  schemaVersion: number;
  seed: number;
  users: Record<ID, User>;
  properties: Record<ID, Property>;
  priceHistory: Record<ID, PricePoint[]>; // by propertyId, oldest first
  shareRules: ShareRules[]; // versioned, last = current
  affiliateRules: AffiliateRules[];
  lots: Record<ID, Lot>;
  orders: Record<ID, Order>;
  payments: Record<ID, Payment>;
  /** Optional so older snapshots still type-check. */
  paymentConfirmations?: Record<ID, PaymentConfirmation>;
  trades: Trade[]; // newest first, capped
  purchases: Record<ID, PermanentPurchase>;
  /** Unit inventory per property. Optional so older snapshots still type-check; selectUnits() derives a fallback. */
  units?: Record<ID, Unit>;
  ownedUnits: Record<ID, OwnedUnit>;
  referrals: Record<ID, Referral>;
  payouts: Record<ID, PayoutRequest>;
  posts: Record<ID, Post>;
  notices: Record<ID, Notice>;
  news: NewsItem[];
  polls: Record<ID, Poll>;
  elections: Record<ID, Election>;
  leads: Record<ID, Lead>;
  templates: Record<ID, NotificationTemplate>;
  notifications: NotificationLog[];
  reports: Record<ID, Report>;
  audit: AuditEntry[];
  tickets: Record<ID, SupportTicket>;
  staff: Record<ID, User>; // admin users
  /** Landing leads already imported from the API server (`phone|createdAt` keys), so polling never creates duplicates. */
  importedLeads?: Record<string, true>;
}
