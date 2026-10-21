// Static content used by the seed generator and the live engine: property
// definitions, construction milestones (PLAN 8.3), Bangladesh paperwork steps
// (PLAN 3.4 / 8.4), notification templates, and the news pool.

import type { ID, Money, NotificationChannel, PaperworkActor, PropertyStatus, PropertyType } from './types.ts';

// ---------- Properties ----------

export interface PropertySpec {
  id: ID;
  slug: string;
  name: string;
  nameBn: string;
  type: PropertyType;
  status: PropertyStatus;
  headline: string;
  description: string;
  images: string[];
  viewerUnit: string;
  totalShares: number;
  /** Fraction of shares already sold at seed time. */
  soldFraction: number;
  /** Today's management sell price. */
  sharePrice: Money;
  /** Annual appreciation used to back-fill price history (percent). */
  annualAppreciationPct: number;
  /** Buy-back spread below sell price (percent). */
  spreadPct: number;
  minShares: number;
  maxSharesPerInvestor: number;
  areaSqft: number;
  floors?: string;
  amenities: string[];
  /** Overall construction progress 0-100 at seed time (drives milestone fill). */
  overallProgress: number;
  tradingFrozen?: boolean;
}

const PURBACHAL = { lat: 23.8365, lng: 90.5265 };

export const PURBACHAL_TRAVEL = [
  { to: 'Hazrat Shahjalal International Airport (approx.)', minutes: 25 },
  { to: 'Gulshan 2 (approx.)', minutes: 30 },
  { to: 'Kuril Flyover (approx.)', minutes: 18 },
  { to: 'Purbachal Expressway (300 ft) (approx.)', minutes: 5 },
  { to: 'Jamuna Future Park (approx.)', minutes: 22 },
];

export const LOCATION = {
  label: 'Purbachal New Town, Dhaka',
  ...PURBACHAL,
  travelTimes: PURBACHAL_TRAVEL,
};

export const PROPERTY_SPECS: PropertySpec[] = [
  {
    id: 'p-suites-a',
    slug: 'hotel-suites-tower-a',
    name: 'Lakeside Pavilion Hotel Suites, Tower A',
    nameBn: 'লেকসাইড প্যাভিলিয়ন হোটেল স্যুট, টাওয়ার এ',
    type: 'suite',
    status: 'under_construction',
    headline: '16-storey lake-facing hotel tower, 18 suites per floor, managed hospitality income.',
    description:
      'Tower A rises 16 storeys above the retail podium with 18 hotel suites per floor (up to 288 keys), each 20 x 20 ft with a lake-facing window. Shares represent a fractional interest in the managed hotel asset; management sells shares and buys them back at the published price.',
    images: ['/renders/hero-day.jpg', '/renders/interior-suite.jpg', '/renders/interior-lobby.jpg', '/renders/hero-night.jpg', '/renders/sky-garden.jpg'],
    viewerUnit: 'suite',
    totalShares: 200_000,
    soldFraction: 0.72,
    sharePrice: 12_500,
    annualAppreciationPct: 11,
    spreadPct: 3,
    minShares: 2,
    maxSharesPerInvestor: 10_000,
    areaSqft: 160_000,
    floors: 'Podium + 16',
    amenities: ['Rooftop pool', 'Sky bridge garden', 'Concierge', 'Lake-view suites', 'Conference suite access', '6 + 2 lifts'],
    overallProgress: 46,
  },
  {
    id: 'p-apartments-b',
    slug: 'serviced-apartments-tower-b',
    name: 'Lakeside Pavilion Serviced Apartments, Tower B',
    nameBn: 'লেকসাইড প্যাভিলিয়ন সার্ভিসড অ্যাপার্টমেন্ট, টাওয়ার বি',
    type: 'apartment',
    status: 'under_construction',
    headline: 'Twin tower of serviced apartments for long-stay corporate and NRB guests.',
    description:
      'Tower B mirrors Tower A with serviced apartments (studio to two-bed) operated under the same hospitality management. Shares track the managed rental asset with twice-yearly buy-back windows.',
    images: ['/renders/pool-deck.jpg', '/renders/interior-suite.jpg', '/renders/sky-garden.jpg', '/renders/interior-pool.jpg'],
    viewerUnit: 'apartment',
    totalShares: 220_000,
    soldFraction: 0.58,
    sharePrice: 10_000,
    annualAppreciationPct: 10,
    spreadPct: 3,
    minShares: 2,
    maxSharesPerInvestor: 11_000,
    areaSqft: 160_000,
    floors: 'Podium + 16',
    amenities: ['Serviced kitchens', 'Laundry', 'Rooftop pool', 'Co-working lounge', 'Kids zone access', '24/7 security'],
    overallProgress: 41,
  },
  {
    id: 'p-retail',
    slug: 'retail-podium-units',
    name: 'Retail Podium Units',
    nameBn: 'রিটেইল পোডিয়াম ইউনিট',
    type: 'retail',
    status: 'under_construction',
    headline: 'Five-level retail podium with lake promenade, banks, pharmacy and lifestyle brands.',
    description:
      'The 250 x 420 ft podium holds five retail levels with 8 + 4 lifts and 4 x 4 escalators. Shares represent a fractional interest in the leased retail floor plate.',
    images: ['/renders/retail-front.jpg', '/renders/interior-retail.jpg', '/renders/arrival-drive.jpg'],
    viewerUnit: 'retail',
    totalShares: 150_000,
    soldFraction: 0.64,
    sharePrice: 8_000,
    annualAppreciationPct: 9,
    spreadPct: 2.5,
    minShares: 5,
    maxSharesPerInvestor: 7_500,
    areaSqft: 420_000,
    floors: 'G + 4 podium',
    amenities: ['Lake promenade', 'Escalator atrium', 'Banks and ATMs', 'Pharmacy and medical', 'Kids zone', '2 basement car parks'],
    overallProgress: 52,
  },
  {
    id: 'p-dining',
    slug: 'restaurant-and-cafe',
    name: 'Lakeside Restaurant & Café',
    nameBn: 'লেকসাইড রেস্টুরেন্ট ও ক্যাফে',
    type: 'restaurant',
    status: 'under_construction',
    headline: 'Two dining halls and a lobby café with full-height lake glazing.',
    description:
      'All-day dining, a banquet hall and a lobby café with terrace seating on the lake. Shares track the F&B asset operated by the hospitality manager.',
    images: ['/renders/interior-restaurant.jpg', '/renders/interior-coffee.jpg', '/renders/interior-lobby.jpg'],
    viewerUnit: 'restaurant',
    totalShares: 60_000,
    soldFraction: 0.81,
    sharePrice: 5_000,
    annualAppreciationPct: 8,
    spreadPct: 2.5,
    minShares: 5,
    maxSharesPerInvestor: 3_000,
    areaSqft: 24_000,
    floors: 'Podium L1-L2',
    amenities: ['Lake terrace', 'Banquet hall', 'Lobby café', 'Private dining rooms', 'Show kitchen'],
    overallProgress: 38,
  },
  {
    id: 'p-fitness',
    slug: 'fitness-club-and-pool',
    name: 'Fitness Club & Rooftop Pools',
    nameBn: 'ফিটনেস ক্লাব ও রুফটপ পুল',
    type: 'gym',
    status: 'under_construction',
    headline: 'Top-podium fitness club and the twin pool deck between the towers.',
    description:
      'A membership fitness club on the top podium level with cardio facing the lake, strength zones, studios and the two pools between the towers. Shares track the club and pool membership asset.',
    images: ['/renders/interior-gym.jpg', '/renders/interior-pool.jpg', '/renders/pool-deck.jpg'],
    viewerUnit: 'gym',
    totalShares: 40_000,
    soldFraction: 0.47,
    sharePrice: 6_500,
    annualAppreciationPct: 8.5,
    spreadPct: 2.5,
    minShares: 4,
    maxSharesPerInvestor: 2_000,
    areaSqft: 36_000,
    floors: 'Podium L5 + pool deck',
    amenities: ['Two pools', 'Cardio row with lake view', 'Strength zone', 'Yoga studio', 'Sauna', 'Juice bar'],
    overallProgress: 35,
  },
  {
    id: 'p-residences-2',
    slug: 'lakeside-residences-phase-2',
    name: 'Lakeside Residences, Phase 2',
    nameBn: 'লেকসাইড রেসিডেন্সেস, ফেজ ২',
    type: 'apartment',
    status: 'planning',
    headline: 'Sister project: lake-edge residential phase on the adjoining Purbachal plot, now in planning.',
    description:
      'Phase 2 extends the Lakeside masterplan with residential apartments on the adjoining plot. Approvals and soil tests are under way; shares are offered at the launch price before construction begins.',
    images: ['/renders/aerial-site.jpg', '/renders/interior-conference.jpg', '/renders/rooftop-planting.jpg', '/renders/hero-night.jpg'],
    viewerUnit: 'apartment',
    totalShares: 80_000,
    soldFraction: 0.12,
    sharePrice: 25_000,
    annualAppreciationPct: 6,
    spreadPct: 4,
    minShares: 1,
    maxSharesPerInvestor: 4_000,
    areaSqft: 210_000,
    floors: 'Planned G + 14',
    amenities: ['Lake-edge park', 'Community hall', 'Rooftop gardens', 'Covered parking'],
    overallProgress: 2,
  },
];

// ---------- Construction milestones (PLAN 8.3) ----------

export const MILESTONE_TEMPLATE: { name: string; nameBn: string; weightPct: number }[] = [
  { name: 'Approvals, site setup, soil test', nameBn: 'অনুমোদন, সাইট সেটআপ, মাটি পরীক্ষা', weightPct: 3 },
  { name: 'Piling and pile caps', nameBn: 'পাইলিং ও পাইল ক্যাপ', weightPct: 10 },
  { name: 'Excavation, retaining walls, dewatering', nameBn: 'খনন, রিটেইনিং ওয়াল, ডিওয়াটারিং', weightPct: 10 },
  { name: 'Basement structure B2, B1', nameBn: 'বেসমেন্ট কাঠামো বি২, বি১', weightPct: 10 },
  { name: 'Podium structure and transfer slab', nameBn: 'পোডিয়াম কাঠামো ও ট্রান্সফার স্ল্যাব', weightPct: 10 },
  { name: 'Tower A and B structure, floor by floor', nameBn: 'টাওয়ার এ ও বি কাঠামো, ফ্লোর ধরে', weightPct: 25 },
  { name: 'Building services rough-in, lifts', nameBn: 'বিল্ডিং সার্ভিস রাফ-ইন, লিফট', weightPct: 10 },
  { name: 'Façade and envelope', nameBn: 'ফাসাড ও এনভেলপ', weightPct: 8 },
  { name: 'Interior finishes, hotel and retail fit-out', nameBn: 'ইন্টেরিয়র ফিনিশ, হোটেল ও রিটেইল ফিট-আউট', weightPct: 9 },
  { name: 'External works, testing, occupancy certificate, handover', nameBn: 'বহিঃকাজ, পরীক্ষা, অকুপেন্সি সার্টিফিকেট, হস্তান্তর', weightPct: 5 },
];

export const MILESTONE_PHOTOS = [
  '/renders/construction-01.jpg',
  '/renders/construction-02.jpg',
  '/renders/construction-03.jpg',
  '/renders/day-morning.jpg',
  '/renders/aerial-site.jpg',
  '/renders/pano-lakefront-evening.jpg',
];

// ---------- Bangladesh paperwork steps (PLAN 3.4 + 8.4) ----------

export interface PaperworkStepSpec {
  title: string;
  titleBn: string;
  description: string;
  actor: PaperworkActor;
  requiredDocuments: string[];
  /** Fee as a percent of the deed value, or a fixed amount, or none. */
  feePct?: number;
  feeFixed?: Money;
  feeNote?: string;
  /** Settings key this fee follows, so admins can edit the rate. */
  feeSettingKey?: 'stampDutyPct' | 'registrationFeePct' | 'localGovtTaxPct' | 'gainTaxPct' | 'rajukTransferPct' | 'vatPct';
}

export const PAPERWORK_TEMPLATE: PaperworkStepSpec[] = [
  {
    title: 'Booking and allotment letter',
    titleBn: 'বুকিং ও বরাদ্দপত্র',
    description: 'Booking money received and the allotment letter issued for the chosen unit.',
    actor: 'developer',
    requiredDocuments: ['Booking form', 'NID or passport copy', 'Two passport photos', 'Booking money receipt'],
    feeFixed: 500_000,
    feeNote: 'Booking money, adjusted against the price.',
  },
  {
    title: 'Title verification',
    titleBn: 'মালিকানা যাচাই',
    description:
      'Lawyer checks 25+ years of title: CS/SA/RS/BS/City Jarip khatian match (name, dag, area), deed chain (bia dalil), DCR, seller mutation (namjari) and land development tax receipts (khajna).',
    actor: 'lawyer',
    requiredDocuments: ['Khatian copies (CS/SA/RS/BS/City Jarip)', 'Bia dalil chain', 'DCR', 'Namjari certificate', 'Khajna receipts'],
    feeFixed: 25_000,
    feeNote: "Lawyer's title search fee.",
  },
  {
    title: 'RAJUK plan approval and occupancy check',
    titleBn: 'রাজউক নকশা অনুমোদন ও অকুপেন্সি যাচাই',
    description: 'Confirm the RAJUK allotment/lease, approved plan and (on completion) the occupancy certificate. Purbachal leased plots need RAJUK transfer permission.',
    actor: 'developer',
    requiredDocuments: ['RAJUK allotment or lease', 'Approved building plan', 'RAJUK transfer permission (Purbachal)', 'Occupancy certificate (when issued)'],
  },
  {
    title: 'Non-encumbrance and bank lien check',
    titleBn: 'দায়মুক্তি ও ব্যাংক লিয়েন যাচাই',
    description: 'Non-encumbrance certificate from the Sub-Registry; confirm no mortgage, court case or acquisition notice.',
    actor: 'lawyer',
    requiredDocuments: ['Non-encumbrance certificate', 'Bank no-lien letter', 'Court case search'],
    feeFixed: 8_000,
    feeNote: 'Search fees and certificate.',
  },
  {
    title: 'Registered sale agreement (bainanama)',
    titleBn: 'নিবন্ধিত বায়নানামা',
    description: 'Registered baina between buyer and developer fixing price, schedule and handover terms.',
    actor: 'lawyer',
    requiredDocuments: ['Draft bainanama', 'NID and TIN of buyer', 'Photos', 'Advance payment receipt'],
    feeFixed: 15_000,
    feeNote: 'Baina registration and stamp.',
  },
  {
    title: 'Instalment schedule and receipts',
    titleBn: 'কিস্তির সময়সূচি ও রসিদ',
    description: 'Instalments paid per schedule by RTGS, pay order or bank transfer; each receipt filed here.',
    actor: 'buyer',
    requiredDocuments: ['Instalment receipts', 'Bank advice or pay order copies'],
  },
  {
    title: 'Sale deed (saf-kabala) drafting and duties',
    titleBn: 'সাফ-কবলা দলিল প্রস্তুতি ও শুল্ক',
    description: 'Deed drafted; stamp duty, registration fee, local government tax and RAJUK transfer tax paid by bank challan or pay order. Seller gain tax noted.',
    actor: 'lawyer',
    requiredDocuments: ['Draft saf-kabala', 'Stamp duty challan', 'Registration fee challan', 'Local govt tax receipt', 'Return-filing proof (if above threshold)'],
    feePct: 8.5,
    feeSettingKey: 'stampDutyPct',
    feeNote: 'Stamp duty 1.5% + registration 1% + local govt tax 2% + RAJUK 4% (rates editable in Settings).',
  },
  {
    title: 'Registration at Sub-Registry Office',
    titleBn: 'সাব-রেজিস্ট্রি অফিসে নিবন্ধন',
    description: 'Buyer and developer representative attend with NID, TIN, photos; biometric fingerprints recorded; deed registered.',
    actor: 'office',
    requiredDocuments: ['Original NID or passport', 'TIN certificate', 'Photos', 'Paid challans'],
    feeFixed: 5_000,
    feeNote: 'Office and deed-writer charges.',
  },
  {
    title: "Mutation into buyer's name and DCR",
    titleBn: 'ক্রেতার নামে নামজারি ও ডিসিআর',
    description: 'Namjari application at the AC (Land) office, hearing, mutation khatian and DCR collected.',
    actor: 'lawyer',
    requiredDocuments: ['Registered deed copy', 'Namjari application', 'Khajna receipt', 'Mutation khatian', 'DCR'],
    feeFixed: 12_000,
    feeNote: 'Mutation fees and lawyer charge.',
  },
  {
    title: 'Handover, possession letter and utility transfer',
    titleBn: 'হস্তান্তর, দখলপত্র ও ইউটিলিটি স্থানান্তর',
    description: 'Final inspection, snag list, possession letter, keys, and transfer of electricity, gas and water accounts.',
    actor: 'developer',
    requiredDocuments: ['Snag list sign-off', 'Possession letter', 'Utility transfer forms', 'Service charge agreement'],
  },
];

// ---------- Notification templates ----------

export interface TemplateSpec {
  key: string;
  channel: NotificationChannel;
  subject?: string;
  body: string;
  bodyBn?: string;
}

export const TEMPLATE_SPECS: TemplateSpec[] = [
  // welcome
  { key: 'welcome', channel: 'email', subject: 'Welcome to Lakeside Pavilion, {{name}}', body: 'Dear {{name}},\n\nYour account is created. Complete your KYC to start investing in Lakeside Pavilion. Your referral code is {{referralCode}}.\n\nLakeside Pavilion Investor Services', bodyBn: 'প্রিয় {{name}},\n\nআপনার অ্যাকাউন্ট তৈরি হয়েছে। বিনিয়োগ শুরু করতে কেওয়াইসি সম্পন্ন করুন। আপনার রেফারেল কোড {{referralCode}}।' },
  { key: 'welcome', channel: 'sms', body: 'Lakeside Pavilion: welcome {{name}}. Complete KYC in the app to start investing.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: স্বাগতম {{name}}। বিনিয়োগ শুরু করতে অ্যাপে কেওয়াইসি সম্পন্ন করুন।' },
  { key: 'welcome', channel: 'in_app', subject: 'Welcome', body: 'Welcome, {{name}}. Complete KYC to unlock trading.', bodyBn: 'স্বাগতম, {{name}}। ট্রেডিং চালু করতে কেওয়াইসি সম্পন্ন করুন।' },
  // kyc_submitted
  { key: 'kyc_submitted', channel: 'email', subject: 'KYC received', body: 'Dear {{name}},\n\nWe have received your KYC submission on {{date}}. Review usually completes within 2 working days.', bodyBn: 'প্রিয় {{name}},\n\n{{date}} তারিখে আপনার কেওয়াইসি জমা পেয়েছি। সাধারণত ২ কর্মদিবসে পর্যালোচনা শেষ হয়।' },
  { key: 'kyc_submitted', channel: 'sms', body: 'Lakeside Pavilion: KYC received. We will notify you after review.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: কেওয়াইসি পাওয়া গেছে। পর্যালোচনার পর জানানো হবে।' },
  { key: 'kyc_submitted', channel: 'in_app', subject: 'KYC submitted', body: 'Your KYC is under review.', bodyBn: 'আপনার কেওয়াইসি পর্যালোচনাধীন।' },
  // kyc_approved
  { key: 'kyc_approved', channel: 'email', subject: 'KYC approved — you can invest now', body: 'Dear {{name}},\n\nYour KYC is approved (level {{level}}). You can now buy shares from the trade desk.', bodyBn: 'প্রিয় {{name}},\n\nআপনার কেওয়াইসি অনুমোদিত (লেভেল {{level}})। এখন ট্রেড ডেস্ক থেকে শেয়ার কিনতে পারবেন।' },
  { key: 'kyc_approved', channel: 'sms', body: 'Lakeside Pavilion: your KYC is approved. You can invest now.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: আপনার কেওয়াইসি অনুমোদিত। এখন বিনিয়োগ করতে পারবেন।' },
  { key: 'kyc_approved', channel: 'in_app', subject: 'KYC approved', body: 'Trading is unlocked for your account.', bodyBn: 'আপনার অ্যাকাউন্টে ট্রেডিং চালু হয়েছে।' },
  // kyc_needs_changes
  { key: 'kyc_needs_changes', channel: 'email', subject: 'KYC: changes requested', body: 'Dear {{name}},\n\nOur compliance team needs changes to your KYC: {{note}}\n\nPlease update and resubmit in the app.', bodyBn: 'প্রিয় {{name}},\n\nকমপ্লায়েন্স টিম আপনার কেওয়াইসিতে পরিবর্তন চেয়েছে: {{note}}\n\nঅনুগ্রহ করে অ্যাপে আপডেট করে পুনরায় জমা দিন।' },
  { key: 'kyc_needs_changes', channel: 'sms', body: 'Lakeside Pavilion: your KYC needs changes. Please open the app for details.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: আপনার কেওয়াইসিতে পরিবর্তন প্রয়োজন। বিস্তারিত অ্যাপে দেখুন।' },
  { key: 'kyc_needs_changes', channel: 'in_app', subject: 'KYC needs changes', body: '{{note}}', bodyBn: '{{note}}' },
  // payment_received
  { key: 'payment_received', channel: 'email', subject: 'Payment received — awaiting verification', body: 'Dear {{name}},\n\nWe received your {{method}} payment of {{amount}} for order {{orderId}}. It is awaiting human verification by our finance team.', bodyBn: 'প্রিয় {{name}},\n\nঅর্ডার {{orderId}} এর জন্য আপনার {{method}} পেমেন্ট {{amount}} পেয়েছি। এটি ফিন্যান্স টিমের যাচাইয়ের অপেক্ষায়।' },
  { key: 'payment_received', channel: 'sms', body: 'Lakeside Pavilion: payment of {{amount}} received for {{orderId}}. Awaiting verification.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: {{orderId}} এর জন্য {{amount}} পেমেন্ট পাওয়া গেছে। যাচাই অপেক্ষমাণ।' },
  { key: 'payment_received', channel: 'in_app', subject: 'Payment received', body: '{{amount}} via {{method}} is awaiting verification.', bodyBn: '{{method}} মাধ্যমে {{amount}} যাচাইয়ের অপেক্ষায়।' },
  // payment_verified
  { key: 'payment_verified', channel: 'email', subject: 'Payment verified', body: 'Dear {{name}},\n\nYour payment of {{amount}} for order {{orderId}} is verified. Your shares are being allotted.', bodyBn: 'প্রিয় {{name}},\n\nঅর্ডার {{orderId}} এর জন্য {{amount}} পেমেন্ট যাচাই হয়েছে। আপনার শেয়ার বরাদ্দ হচ্ছে।' },
  { key: 'payment_verified', channel: 'sms', body: 'Lakeside Pavilion: payment {{amount}} verified for {{orderId}}.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: {{orderId}} এর জন্য {{amount}} পেমেন্ট যাচাই হয়েছে।' },
  { key: 'payment_verified', channel: 'in_app', subject: 'Payment verified', body: 'Payment for {{orderId}} verified.', bodyBn: '{{orderId}} এর পেমেন্ট যাচাই হয়েছে।' },
  // order_confirmed
  { key: 'order_confirmed', channel: 'email', subject: 'Order confirmed — shares allotted', body: 'Dear {{name}},\n\nOrder {{orderId}} is confirmed: {{shares}} shares in {{property}}. Maturity date: {{maturesAt}}. View your holdings in the app.', bodyBn: 'প্রিয় {{name}},\n\nঅর্ডার {{orderId}} নিশ্চিত: {{property}} এ {{shares}} শেয়ার। মেয়াদপূর্তি: {{maturesAt}}।' },
  { key: 'order_confirmed', channel: 'sms', body: 'Lakeside Pavilion: order {{orderId}} confirmed. {{shares}} shares allotted.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: অর্ডার {{orderId}} নিশ্চিত। {{shares}} শেয়ার বরাদ্দ।' },
  { key: 'order_confirmed', channel: 'in_app', subject: 'Order confirmed', body: '{{shares}} shares in {{property}} allotted.', bodyBn: '{{property}} এ {{shares}} শেয়ার বরাদ্দ।' },
  // report_ready (sms must only say a report is ready and to check email)
  { key: 'report_ready', channel: 'email', subject: 'Your {{reportName}} is ready', body: 'Dear {{name}},\n\nYour {{reportName}} for {{period}} is attached and available in Reports.', bodyBn: 'প্রিয় {{name}},\n\n{{period}} সময়ের {{reportName}} সংযুক্ত আছে এবং রিপোর্ট বিভাগে পাওয়া যাবে।' },
  { key: 'report_ready', channel: 'sms', body: 'Lakeside Pavilion: your statement is ready, please check your email.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: আপনার স্টেটমেন্ট প্রস্তুত, অনুগ্রহ করে ইমেইল দেখুন।' },
  { key: 'report_ready', channel: 'in_app', subject: 'Report ready', body: 'Your {{reportName}} is ready to download.', bodyBn: 'আপনার {{reportName}} ডাউনলোডের জন্য প্রস্তুত।' },
  // maturity_reminder
  { key: 'maturity_reminder', channel: 'email', subject: 'Shares maturing soon', body: 'Dear {{name}},\n\n{{shares}} shares in {{property}} mature on {{maturesAt}}. After maturity you can sell back at the published price without penalty.', bodyBn: 'প্রিয় {{name}},\n\n{{property}} এ {{shares}} শেয়ার {{maturesAt}} তারিখে মেয়াদপূর্ণ হবে। এরপর জরিমানা ছাড়া বিক্রি করতে পারবেন।' },
  { key: 'maturity_reminder', channel: 'sms', body: 'Lakeside Pavilion: {{shares}} shares in {{property}} mature on {{maturesAt}}.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: {{property}} এ {{shares}} শেয়ার {{maturesAt}} তারিখে মেয়াদপূর্ণ।' },
  { key: 'maturity_reminder', channel: 'in_app', subject: 'Maturity reminder', body: '{{shares}} shares in {{property}} mature {{maturesAt}}.', bodyBn: '{{property}} এ {{shares}} শেয়ার {{maturesAt}} মেয়াদপূর্ণ।' },
  // buyback_window_open
  { key: 'buyback_window_open', channel: 'email', subject: 'Buy-back window open', body: 'Dear {{name}},\n\nThe management buy-back window is open from {{opensAt}} to {{closesAt}}. Sell-back requests placed in this window are settled in the window batch.', bodyBn: 'প্রিয় {{name}},\n\nম্যানেজমেন্ট বাই-ব্যাক উইন্ডো {{opensAt}} থেকে {{closesAt}} পর্যন্ত খোলা।' },
  { key: 'buyback_window_open', channel: 'sms', body: 'Lakeside Pavilion: buy-back window open until {{closesAt}}.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: বাই-ব্যাক উইন্ডো {{closesAt}} পর্যন্ত খোলা।' },
  { key: 'buyback_window_open', channel: 'in_app', subject: 'Buy-back window open', body: 'Open until {{closesAt}}.', bodyBn: '{{closesAt}} পর্যন্ত খোলা।' },
  // referral_qualified
  { key: 'referral_qualified', channel: 'email', subject: 'Referral bonus earned', body: 'Dear {{name}},\n\n{{invitee}} completed a first verified purchase. A bonus of {{amount}} is credited to your affiliate ledger.', bodyBn: 'প্রিয় {{name}},\n\n{{invitee}} প্রথম যাচাইকৃত ক্রয় সম্পন্ন করেছেন। {{amount}} বোনাস আপনার অ্যাফিলিয়েট লেজারে যোগ হয়েছে।' },
  { key: 'referral_qualified', channel: 'sms', body: 'Lakeside Pavilion: referral bonus {{amount}} credited.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: রেফারেল বোনাস {{amount}} যোগ হয়েছে।' },
  { key: 'referral_qualified', channel: 'in_app', subject: 'Referral qualified', body: '{{invitee}} qualified. Bonus {{amount}}.', bodyBn: '{{invitee}} যোগ্য হয়েছেন। বোনাস {{amount}}।' },
  // notice_published
  { key: 'notice_published', channel: 'email', subject: 'Notice: {{title}}', body: 'Dear {{name}},\n\n{{title}}\n\n{{body}}', bodyBn: 'প্রিয় {{name}},\n\n{{title}}\n\n{{body}}' },
  { key: 'notice_published', channel: 'sms', body: 'Lakeside Pavilion notice: {{title}}. See the app for details.', bodyBn: 'লেকসাইড প্যাভিলিয়ন নোটিশ: {{title}}। বিস্তারিত অ্যাপে।' },
  { key: 'notice_published', channel: 'in_app', subject: '{{title}}', body: '{{body}}', bodyBn: '{{body}}' },
  // extra operational keys used by actions
  { key: 'registration_approved', channel: 'email', subject: 'Registration approved', body: 'Dear {{name}},\n\nYour registration is approved. Sign in to continue.', bodyBn: 'প্রিয় {{name}},\n\nআপনার নিবন্ধন অনুমোদিত। চালিয়ে যেতে সাইন ইন করুন।' },
  { key: 'registration_approved', channel: 'sms', body: 'Lakeside Pavilion: your registration is approved.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: আপনার নিবন্ধন অনুমোদিত।' },
  { key: 'registration_approved', channel: 'in_app', subject: 'Registration approved', body: 'Your registration is approved.', bodyBn: 'আপনার নিবন্ধন অনুমোদিত।' },
  { key: 'sell_back_approved', channel: 'email', subject: 'Sell-back approved', body: 'Dear {{name}},\n\nYour sell-back of {{shares}} shares in {{property}} is approved. Net proceeds {{amount}} will be paid to your payout account.', bodyBn: 'প্রিয় {{name}},\n\n{{property}} এ {{shares}} শেয়ার বিক্রি অনুমোদিত। নিট {{amount}} আপনার পে-আউট অ্যাকাউন্টে যাবে।' },
  { key: 'sell_back_approved', channel: 'sms', body: 'Lakeside Pavilion: sell-back approved, net {{amount}}.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: বিক্রি অনুমোদিত, নিট {{amount}}।' },
  { key: 'sell_back_approved', channel: 'in_app', subject: 'Sell-back approved', body: 'Net proceeds {{amount}}.', bodyBn: 'নিট প্রাপ্তি {{amount}}।' },
  { key: 'payment_rejected', channel: 'email', subject: 'Payment could not be verified', body: 'Dear {{name}},\n\nWe could not verify your payment for order {{orderId}}: {{note}}. Please contact support or resubmit.', bodyBn: 'প্রিয় {{name}},\n\nঅর্ডার {{orderId}} এর পেমেন্ট যাচাই করা যায়নি: {{note}}।' },
  { key: 'payment_rejected', channel: 'sms', body: 'Lakeside Pavilion: payment for {{orderId}} could not be verified. See the app.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: {{orderId}} এর পেমেন্ট যাচাই হয়নি। অ্যাপ দেখুন।' },
  { key: 'payment_rejected', channel: 'in_app', subject: 'Payment not verified', body: '{{note}}', bodyBn: '{{note}}' },
  { key: 'payout_paid', channel: 'email', subject: 'Affiliate payout sent', body: 'Dear {{name}},\n\nYour affiliate payout of {{amount}} has been sent to your payout account.', bodyBn: 'প্রিয় {{name}},\n\nআপনার অ্যাফিলিয়েট পে-আউট {{amount}} পাঠানো হয়েছে।' },
  { key: 'payout_paid', channel: 'sms', body: 'Lakeside Pavilion: payout {{amount}} sent.', bodyBn: 'লেকসাইড প্যাভিলিয়ন: পে-আউট {{amount}} পাঠানো হয়েছে।' },
  { key: 'payout_paid', channel: 'in_app', subject: 'Payout sent', body: '{{amount}} sent.', bodyBn: '{{amount}} পাঠানো হয়েছে।' },
  { key: 'broadcast', channel: 'email', subject: '{{title}}', body: '{{body}}', bodyBn: '{{body}}' },
  { key: 'broadcast', channel: 'sms', body: 'Lakeside Pavilion: {{title}}', bodyBn: 'লেকসাইড প্যাভিলিয়ন: {{title}}' },
  { key: 'broadcast', channel: 'in_app', subject: '{{title}}', body: '{{body}}', bodyBn: '{{body}}' },
];

// ---------- News pool (EN + BN) ----------

export interface NewsLine {
  en: string;
  bn: string;
  source: 'maintenance' | 'property_management' | 'market';
  importance?: 'low' | 'normal' | 'high';
  /** When true the engine attaches a random property id. */
  perProperty?: boolean;
}

export const NEWS_POOL: NewsLine[] = [
  { en: 'Tower A core reached level 9; slab cycle holding at 9 days per floor.', bn: 'টাওয়ার এ কোর লেভেল ৯ এ পৌঁছেছে; প্রতি ফ্লোর ৯ দিনের স্ল্যাব সাইকেল বজায়।', source: 'property_management', importance: 'high' },
  { en: 'Tower B transfer slab pour completed overnight, 1,420 cubic metres.', bn: 'টাওয়ার বি ট্রান্সফার স্ল্যাব ঢালাই রাতভর সম্পন্ন, ১,৪২০ ঘনমিটার।', source: 'property_management', importance: 'high' },
  { en: 'Podium level 3 escalator pits handed to the MEP contractor.', bn: 'পোডিয়াম লেভেল ৩ এস্কেলেটর পিট এমইপি ঠিকাদারকে হস্তান্তর।', source: 'property_management' },
  { en: 'Monthly drone survey uploaded; before/after slider updated on listing pages.', bn: 'মাসিক ড্রোন জরিপ আপলোড; লিস্টিং পাতায় আগে/পরে স্লাইডার হালনাগাদ।', source: 'property_management' },
  { en: "Engineer's progress report for the month is available in Documents.", bn: 'এ মাসের প্রকৌশলীর অগ্রগতি প্রতিবেদন ডকুমেন্টসে পাওয়া যাচ্ছে।', source: 'property_management' },
  { en: 'Façade mock-up panel approved by the design team after wind-load review.', bn: 'উইন্ড-লোড পর্যালোচনার পর ফাসাড মক-আপ প্যানেল ডিজাইন টিমের অনুমোদন পেয়েছে।', source: 'property_management' },
  { en: 'Dewatering at basement B2 reduced to two pumps as the water table settled.', bn: 'পানির স্তর স্থিতিশীল হওয়ায় বেসমেন্ট বি২ এ ডিওয়াটারিং দুই পাম্পে নামানো হয়েছে।', source: 'maintenance' },
  { en: 'Retaining wall anchors tested at 1.5x design load; all passed.', bn: 'রিটেইনিং ওয়াল অ্যাঙ্কর ১.৫ গুণ ডিজাইন লোডে পরীক্ষিত; সব উত্তীর্ণ।', source: 'maintenance' },
  { en: 'Site road to the 60 ft road re-graded ahead of the monsoon.', bn: 'বর্ষার আগে ৬০ ফুট সড়কমুখী সাইট রাস্তা পুনরায় গ্রেড করা হয়েছে।', source: 'maintenance' },
  { en: 'Tower crane 2 climbed to 72 m; weekly inspection logged.', bn: 'টাওয়ার ক্রেন ২ উঠেছে ৭২ মিটারে; সাপ্তাহিক পরিদর্শন নথিভুক্ত।', source: 'maintenance' },
  { en: 'Pile integrity tests on the east grid returned no anomalies.', bn: 'পূর্ব গ্রিডে পাইল ইন্টিগ্রিটি পরীক্ষায় কোনো অস্বাভাবিকতা পাওয়া যায়নি।', source: 'maintenance' },
  { en: 'Concrete cube results for the week averaged 36 MPa against a 30 MPa target.', bn: 'সপ্তাহের কংক্রিট কিউব ফল গড় ৩৬ এমপিএ, লক্ষ্য ৩০ এমপিএ।', source: 'maintenance' },
  { en: 'Safety stand-down held after a near miss; netting on levels 6-8 replaced.', bn: 'নিয়ার মিসের পর সেফটি স্ট্যান্ড-ডাউন; লেভেল ৬-৮ এ নেটিং প্রতিস্থাপন।', source: 'maintenance', importance: 'high' },
  { en: 'Rooftop pool shell waterproofing specification finalised.', bn: 'রুফটপ পুল শেল ওয়াটারপ্রুফিং স্পেসিফিকেশন চূড়ান্ত।', source: 'property_management' },
  { en: 'Lift contractor awarded: 6 + 2 lifts per tower, 8 + 4 for the podium.', bn: 'লিফট ঠিকাদার নিয়োগ: প্রতি টাওয়ারে ৬+২, পোডিয়ামে ৮+৪ লিফট।', source: 'property_management', importance: 'high' },
  { en: 'Lake-edge promenade planting trial started with rain trees and krishnachura.', bn: 'রেইন ট্রি ও কৃষ্ণচূড়া দিয়ে লেকপাড়ের প্রমেনাড রোপণ পরীক্ষা শুরু।', source: 'property_management' },
  { en: 'Sky bridge steel fabrication 60% complete at the Narayanganj yard.', bn: 'নারায়ণগঞ্জ ইয়ার্ডে স্কাই ব্রিজ স্টিল ফেব্রিকেশন ৬০% সম্পন্ন।', source: 'property_management' },
  { en: 'Substation land handed over by DESCO; transformer order placed.', bn: 'ডেসকো সাবস্টেশন জমি হস্তান্তর করেছে; ট্রান্সফরমার অর্ডার দেওয়া হয়েছে।', source: 'property_management' },
  { en: 'Retail podium leasing: two bank branches and a pharmacy signed letters of intent.', bn: 'রিটেইল পোডিয়াম লিজিং: দুটি ব্যাংক শাখা ও একটি ফার্মেসি আগ্রহপত্র সই করেছে।', source: 'market', importance: 'high' },
  { en: 'Hotel operator shortlist narrowed to three international brands.', bn: 'হোটেল অপারেটর সংক্ষিপ্ত তালিকা তিনটি আন্তর্জাতিক ব্র্যান্ডে নেমে এসেছে।', source: 'market', importance: 'high' },
  { en: 'Independent valuation update scheduled for next month across all assets.', bn: 'আগামী মাসে সব সম্পদের স্বাধীন মূল্যায়ন হালনাগাদ নির্ধারিত।', source: 'market' },
  { en: 'Purbachal Expressway service lane opened, cutting airport travel time.', bn: 'পূর্বাচল এক্সপ্রেসওয়ে সার্ভিস লেন চালু, বিমানবন্দর যাত্রার সময় কমেছে।', source: 'market' },
  { en: 'Share price review: management sell price adjusted in line with construction progress.', bn: 'শেয়ার মূল্য পর্যালোচনা: নির্মাণ অগ্রগতির সাথে ম্যানেজমেন্ট বিক্রয়মূল্য সমন্বয়।', source: 'market' },
  { en: 'Buy-back window reminder: the next window opens on 1 November.', bn: 'বাই-ব্যাক উইন্ডো স্মরণিকা: পরবর্তী উইন্ডো ১ নভেম্বর খুলবে।', source: 'market', importance: 'high' },
  { en: 'Quarterly investor letter published in Reports.', bn: 'ত্রৈমাসিক বিনিয়োগকারী পত্র রিপোর্টসে প্রকাশিত।', source: 'market' },
  { en: 'Weekend site visit slots for investors open for booking.', bn: 'বিনিয়োগকারীদের জন্য সাপ্তাহিক ছুটির সাইট পরিদর্শন স্লট বুকিং খোলা।', source: 'property_management' },
  { en: 'Water supply connection application lodged with Dhaka WASA.', bn: 'ঢাকা ওয়াসায় পানি সংযোগের আবেদন জমা।', source: 'property_management' },
  { en: 'Basement B1 waterproofing membrane inspection passed.', bn: 'বেসমেন্ট বি১ ওয়াটারপ্রুফিং মেমব্রেন পরিদর্শন উত্তীর্ণ।', source: 'maintenance' },
  { en: 'Rebar delivery of 420 tonnes received for tower floors 10-12.', bn: 'টাওয়ার ফ্লোর ১০-১২ এর জন্য ৪২০ টন রড সরবরাহ পাওয়া গেছে।', source: 'maintenance' },
  { en: 'Dust suppression schedule increased to three sprays a day.', bn: 'ধুলা নিয়ন্ত্রণে দিনে তিনবার স্প্রে সূচি।', source: 'maintenance', importance: 'low' },
  { en: 'Night works paused for two days for the community festival.', bn: 'সামাজিক উৎসবের জন্য দুই দিন রাতের কাজ স্থগিত।', source: 'maintenance', importance: 'low' },
  { en: 'Generator fuel storage relocated behind the batching plant.', bn: 'জেনারেটর জ্বালানি সংরক্ষণ ব্যাচিং প্ল্যান্টের পেছনে স্থানান্তর।', source: 'maintenance', importance: 'low' },
  { en: 'Workers’ welfare block extended with a new canteen.', bn: 'নতুন ক্যান্টিনসহ শ্রমিক কল্যাণ ব্লক সম্প্রসারিত।', source: 'maintenance', importance: 'low' },
  { en: 'Soil nailing on the north slope completed before rain.', bn: 'বৃষ্টির আগে উত্তর ঢালে সয়েল নেইলিং সম্পন্ন।', source: 'maintenance' },
  { en: 'Fire safety plan submitted to Fire Service and Civil Defence.', bn: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্সে অগ্নি নিরাপত্তা পরিকল্পনা জমা।', source: 'property_management' },
  { en: 'Environmental clearance renewal filed with the Department of Environment.', bn: 'পরিবেশ অধিদপ্তরে পরিবেশ ছাড়পত্র নবায়ন দাখিল।', source: 'property_management' },
  { en: 'Model suite interior mock-up opened for investor viewing at the sales lounge.', bn: 'সেলস লাউঞ্জে বিনিয়োগকারীদের জন্য মডেল স্যুট ইন্টেরিয়র মক-আপ উন্মুক্ত।', source: 'property_management', importance: 'high' },
  { en: 'Kitchen exhaust routing for the dining halls approved by the operator.', bn: 'ডাইনিং হলের কিচেন এক্সহস্ট রাউটিং অপারেটরের অনুমোদন পেয়েছে।', source: 'property_management' },
  { en: 'Gym flooring sample (rubber, 12 mm) selected.', bn: 'জিম ফ্লোরিং নমুনা (রাবার, ১২ মিমি) নির্বাচিত।', source: 'property_management', importance: 'low' },
  { en: 'Pool deck shading study completed; louvre spacing revised.', bn: 'পুল ডেক শেডিং স্টাডি সম্পন্ন; লুভার ব্যবধান সংশোধিত।', source: 'property_management', importance: 'low' },
  { en: 'Two further retail tenants in advanced talks for the lake promenade.', bn: 'লেক প্রমেনাডের জন্য আরও দুই রিটেইল ভাড়াটিয়ার সাথে আলোচনা অগ্রসর।', source: 'market' },
  { en: 'Demand update: Tower A suites now 72% subscribed.', bn: 'চাহিদা হালনাগাদ: টাওয়ার এ স্যুট এখন ৭২% সাবস্ক্রাইবড।', source: 'market' },
  { en: 'NRB investor webinar recording available in Support.', bn: 'এনআরবি বিনিয়োগকারী ওয়েবিনার রেকর্ডিং সাপোর্টে পাওয়া যাচ্ছে।', source: 'market', importance: 'low' },
  { en: 'Service charge framework for permanent owners published for comment.', bn: 'স্থায়ী মালিকদের জন্য সার্ভিস চার্জ কাঠামো মতামতের জন্য প্রকাশিত।', source: 'property_management' },
  { en: 'Community leader election: voting is open this week.', bn: 'কমিউনিটি লিডার নির্বাচন: এই সপ্তাহে ভোট চলছে।', source: 'property_management', importance: 'high' },
  { en: 'Phase 2 soil investigation boreholes completed on the adjoining plot.', bn: 'সংলগ্ন প্লটে ফেজ ২ মাটি অনুসন্ধান বোরহোল সম্পন্ন।', source: 'property_management' },
  { en: 'Phase 2 concept plan submitted to RAJUK for pre-consultation.', bn: 'ফেজ ২ ধারণাগত পরিকল্পনা প্রাক-পরামর্শের জন্য রাজউকে জমা।', source: 'property_management', importance: 'high' },
  { en: 'Lake water quality sampling started for the promenade design.', bn: 'প্রমেনাড নকশার জন্য লেকের পানির মান নমুনা সংগ্রহ শুরু।', source: 'maintenance', importance: 'low' },
  { en: 'Monsoon drainage channels cleared on the north and east boundaries.', bn: 'উত্তর ও পূর্ব সীমানায় বর্ষার নিষ্কাশন নালা পরিষ্কার।', source: 'maintenance' },
  { en: 'Temporary site office moved to the podium level 1 slab.', bn: 'অস্থায়ী সাইট অফিস পোডিয়াম লেভেল ১ স্ল্যাবে স্থানান্তর।', source: 'maintenance', importance: 'low' },
  { en: 'Façade unit glazing samples passed water penetration test.', bn: 'ফাসাড ইউনিট গ্লেজিং নমুনা পানি প্রবেশ পরীক্ষায় উত্তীর্ণ।', source: 'maintenance' },
  { en: 'Elevator shaft plumb survey within 10 mm tolerance for both towers.', bn: 'উভয় টাওয়ারে লিফট শ্যাফট প্লাম্ব জরিপ ১০ মিমি সহনশীলতার মধ্যে।', source: 'maintenance' },
  { en: 'Investor documents: updated floor plans for podium levels 2-4 uploaded.', bn: 'বিনিয়োগকারী নথি: পোডিয়াম লেভেল ২-৪ এর হালনাগাদ ফ্লোর প্ল্যান আপলোড।', source: 'property_management' },
  { en: 'Payment verification desk now open Saturdays 10:00-14:00.', bn: 'পেমেন্ট যাচাই ডেস্ক এখন শনিবার ১০:০০-১৪:০০ খোলা।', source: 'market', importance: 'low' },
  { en: 'Support guide updated with the RTGS steps for permanent purchases.', bn: 'স্থায়ী ক্রয়ের জন্য আরটিজিএস ধাপসহ সাপোর্ট গাইড হালনাগাদ।', source: 'market', importance: 'low' },
  { en: 'Lobby limestone sample approved; bronze reception desk in fabrication.', bn: 'লবি লাইমস্টোন নমুনা অনুমোদিত; ব্রোঞ্জ রিসেপশন ডেস্ক তৈরিতে।', source: 'property_management' },
  { en: 'Conference suite AV specification issued for tender.', bn: 'কনফারেন্স স্যুট এভি স্পেসিফিকেশন দরপত্রের জন্য জারি।', source: 'property_management', importance: 'low' },
  { en: 'Kids zone operator proposals received from three parties.', bn: 'কিডস জোন অপারেটর প্রস্তাব তিন পক্ষ থেকে পাওয়া গেছে।', source: 'market', importance: 'low' },
  { en: 'Sales lounge extended hours during the buy-back window.', bn: 'বাই-ব্যাক উইন্ডোতে সেলস লাউঞ্জ বর্ধিত সময় খোলা।', source: 'market', importance: 'low' },
  { en: 'Reminder: KYC level 2 is required before any permanent-unit booking.', bn: 'স্মরণিকা: স্থায়ী ইউনিট বুকিংয়ের আগে কেওয়াইসি লেভেল ২ প্রয়োজন।', source: 'market' },
];

export const POST_LINES = [
  'Visited the site on Friday, the podium slab looks much bigger in person than in the renders.',
  'Anyone else planning to hold past maturity? The price trend on Tower A has been steady.',
  'Can management share the drone survey as a downloadable PDF as well?',
  'Bought my first 10 shares today, excited to be part of this.',
  'The paperwork tracker is genuinely helpful, my lawyer used the document checklist directly.',
  'Will the retail podium have a mosque or prayer room? Would be good for tenants.',
  'The Bangla toggle makes it easier for my parents to follow their holdings.',
  'Is the November buy-back window confirmed for all properties or only the operational ones?',
  'Appreciated the quick KYC turnaround, approved in a day.',
  'Which payment method clears fastest? bKash was verified within a few hours for me.',
  'Would love a site visit slot on a weekend morning.',
  'The fitness club membership asset is interesting, is there an estimate of members at opening?',
  'Phase 2 pricing looks reasonable for a launch, holding off until approvals though.',
  'How do NRB investors receive buy-back proceeds? Through NRTA?',
  'Good to see the safety stand-down reported openly.',
  'The maturity countdown on the dashboard is a nice touch.',
  'Any update on the hotel operator shortlist?',
  'Can we get an estimate of service charge per sq ft for permanent units?',
  'Referral bonus arrived after my cousin\'s first payment was verified. Smooth.',
  'The restaurant terrace render with the lake view is my favourite.',
];

export const REPLY_LINES = [
  'Agreed, same experience here.',
  'Management replied to this in last month\'s notice, check the notice board.',
  'Good question, following.',
  'I was told the next valuation is due next month.',
  'Yes, the window applies to all properties.',
  'Thanks for sharing this.',
  'Site visit slots are under Support, I booked one yesterday.',
  'bKash and Nagad were both quick for me.',
];

export const TICKET_SUBJECTS = [
  'Unable to upload NID back image',
  'Payment verified but order still shows verifying',
  'Change payout bank account',
  'Request site visit slot',
  'Question about early-exit penalty calculation',
  'Add nominee after approval',
  'Download tax summary for FY2025-26',
  'Referral not showing in my affiliate list',
  'Update phone number',
  'Service charge invoice amount query',
  'Maintenance request not updated',
  'Need English copy of the sale agreement',
];

export const LEAD_INTERESTS: ('shares' | 'whole_unit' | 'both')[] = ['shares', 'shares', 'shares', 'whole_unit', 'both'];
export const LEAD_BUDGETS = ['৳50k-1 lakh', '৳1-5 lakh', '৳5-10 lakh', '৳10-25 lakh', '৳25 lakh+', '৳1-2 crore (unit)'];
export const UTM_SOURCES = ['facebook', 'instagram', 'google', 'youtube', 'linkedin', 'whatsapp', 'qr-hoarding', 'referral'];
export const UTM_CAMPAIGNS = ['launch-oct', 'nrb-uk', 'nrb-uae', 'brand-search', 'retargeting', 'eid-offer', 'investor-webinar'];
