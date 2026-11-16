// New design for Lakeside Pavilion. Plain script, no scroll animation library.
// English lives in the markup; Bangla lives here. Elements carry data-t="key".
const WHATSAPP = '8800000000000';   // placeholder, same as the footer number on the main site

const bn = {
  'nav.invest': 'বিনিয়োগ', 'nav.project': 'প্রকল্প', 'nav.own': 'মালিকানা', 'nav.progress': 'অগ্রগতি', 'nav.management': 'ম্যানেজমেন্ট', 'nav.contact': 'যোগাযোগ', 'nav.signin': 'সাইন ইন',
  'cta.invest': 'এখনই বিনিয়োগ করুন', 'nav.cta': 'বিনিয়োগ করুন', 'ref.capL': 'বিনিয়োগ করলেন', 'ref.capR': 'রেফারেল উপহার পেলেন', 'ref.tag': 'অ্যাফিলিয়েট প্রোগ্রাম', 'ref.title': 'বন্ধুকে রেফার করুন, ৳1,000 পান। কোনো সীমা নেই।', 'ref.lede': 'প্রত্যেক বিনিয়োগকারী ড্যাশবোর্ডে নিজের রেফারেল লিংক পান। আপনার লিংকে যে বন্ধুই যুক্ত হোন, আপনার অ্যাকাউন্টে ৳1,000 উপহার জমা হয়। দশজন হলে ৳10,000, একশজন হলে ৳100,000। কত আয় করবেন, তার কোনো সীমা নেই।', 'ref.s1': 'ড্যাশবোর্ডের অ্যাফিলিয়েট ট্যাব থেকে আপনার লিংক কপি করুন', 'ref.s2': 'বন্ধু, পরিবার আর সহকর্মীদের সাথে শেয়ার করুন', 'ref.s3': 'যে-ই যুক্ত হোন, প্রতিজনের জন্য ৳1,000 পান', 'ref.calcL': 'আপনি যদি রেফার করেন', 'ref.people': 'জনকে', 'ref.earn': 'আপনি পাবেন', 'ref.cta': 'অ্যাকাউন্ট খুলুন', 'ref.cta2': 'যোগাযোগ করুন', 'foot.l11': 'রেফার করে আয় করুন', 'cta.3d': '3ডি মডেল দেখুন', 'cta.details': 'বিস্তারিত দেখুন', 'cta.explore': 'ঘুরে দেখুন',
  'hero.tag': 'পূর্বাচল, ঢাকা', 'hero.title': 'ঢাকা পূর্বাচলে ফাইভ স্টার হোটেলে হালাল ইনভেস্টমেন্টের সুযোগ', 'hero.lede': 'আপনি প্রথম ৳10,000 জমাচ্ছেন কিংবা পরিবারের জন্য স্থায়ী কিছু গড়ছেন, লেকসাইড প্যাভিলিয়নে আপনার জায়গা আছে। মাত্র ৳10,000 দিয়ে শুরু করে বছরে 11% পর্যন্ত আয় করুন, অথবা ৳4,95,000-এর একটি শেয়ার কিনে লেকের পাশে 50 বর্গফুট বাস্তব সম্পত্তির মালিক হোন। দুটো পথ, একটাই হালাল প্রতিশ্রুতি। যেটা আপনার জন্য ঠিক মনে হয়, সেটাই বেছে নিন।', 'logo.place': 'পূর্বাচল, ঢাকা',
  'hero.proof': 'বিনিয়োগকারীরা যুক্ত হচ্ছেন এখনই', 'hero.proofB': 'ঢাকা, চট্টগ্রাম ও প্রবাস থেকে', 'hero.cardEb': '★ বাছাই করা অপশন', 'hero.cardT': 'প্রপার্টি শেয়ার', 'hero.cardS': 'ঢাকায় 50 বর্গফুট প্রকৃত সম্পত্তি', 'hero.pause': 'বিরতি', 'hero.play': 'চালান',
  'hero.t1': 'বিনিয়োগ', 'hero.t2': 'মালিকানা', 'hero.t3': 'বড় বিনিয়োগকারী', 'hero.p1a': 'সর্বনিম্ন', 'hero.p1b': 'বার্ষিক রিটার্ন', 'hero.p1c': 'মেয়াদপূর্তি', 'hero.p1cv': '3 বছর', 'hero.p2a': 'প্রতি শেয়ার', 'hero.p2b': 'আপনার মালিকানা', 'hero.p2bv': '50 বর্গফুট', 'hero.p2c': 'একবারে পরিশোধে', 'hero.p3a': 'পরিসর', 'hero.p3av': '৳2–5 কোটি', 'hero.p3b': 'ভূমিকা', 'hero.p3bv': 'ডিরেক্টর অব সেলস', 'hero.p3c': 'আগ্রহী?', 'hero.p3cv': 'সেলস টিমের সাথে কথা বলুন',
  'opt.tag': 'বিনিয়োগের অপশন', 'opt.title': 'আপনি কীভাবে বিনিয়োগ করতে চান, বেছে নিন।', 'opt.lede': 'কোম্পানিতে বিনিয়োগ আর প্রপার্টি শেয়ার সম্পূর্ণ আলাদা দুটি অপশন। একটি বেছে নিন, অথবা দুটিই নিন।',
  'opt.c1Tag': '৳10,000 থেকে', 'opt.c1': 'কোম্পানিতে বিনিয়োগ', 'opt.c1Loc': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে 9%–11% রিটার্ন, সম্পত্তির মালিকানা নেই', 'opt.c1s1': 'বছরে 9%–11%', 'opt.c1s2': '1 বছর ভেস্টিং', 'opt.c1s3': '3 বছর মেয়াদ', 'opt.c1Note': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত রিটার্ন', 'opt.perUnit': '/ ইউনিট',
  'opt.c2Tag': 'প্রকৃত সম্পত্তি', 'opt.c2': 'প্রপার্টি শেয়ার', 'opt.c2Loc': 'পূর্বাচলে বাস্তব সম্পত্তি, সম্পন্নের পর হালাল মুনাফা', 'opt.c2s1': '50 বর্গফুট', 'opt.c2s2': '≈ 0.020 ডেসিমাল', 'opt.c2s3': 'সম্পন্নের পর 9%–11%', 'opt.c2Note': 'কিস্তিতে, অথবা একবারে ৳4,45,500 (10% ছাড়)',
  'opt.c3Tag': '৳2–5 কোটি', 'opt.c3': 'বড় বিনিয়োগকারী', 'opt.c3Loc': 'বুকিংয়ে জমি, সাথে ডিরেক্টর অব সেলস ভূমিকা', 'opt.c3s1': 'অফিস স্পেস', 'opt.c3s2': 'মাসিক পারিশ্রমিক', 'opt.c3s3': 'বিক্রয় কমিশন', 'opt.c3p1': 'বুকিংয়ের সাথে সাথে আপনার নামে জমি বরাদ্দ', 'opt.c3p2': 'ডিরেক্টর অব সেলস হিসেবে যুক্ত হবেন', 'opt.c3p3': 'নিজের জন্য প্রিমিয়াম অফিস স্পেস, টেবিল ও চেয়ারসহ', 'opt.c3p4': 'সেলস দায়িত্বের জন্য মাসিক পারিশ্রমিক', 'opt.c3p5': 'আপনার বিক্রি করা প্রতিটি শেয়ারে কমিশন', 'opt.c3p6': 'বিক্রির জন্য 50–100 শেয়ার, চাইলে আরও', 'opt.c3p7': 'প্রকল্প সম্পন্নের পর বছরে 9%–11% হালাল ইনসেনটিভ', 'opt.c3p8': 'ওয়েবসাইটে বিনিয়োগকারী হিসেবে নাম থাকবে', 'opt.c3Note': '৳2 কোটি থেকে ৳5 কোটি', 'opt.c3Price': 'সেলস টিমের সাথে কথা বলুন',
  'inv.tag': '৳10,000 থেকে শুরু', 'inv.title': 'অল্প টাকায়, বাস্তব রিটার্ন।', 'inv.lede': '৳10,000-এর ইউনিটে কোম্পানিতে বিনিয়োগ করুন এবং প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে 9%–11% আয় করুন। যত বেশি ইউনিট, তত বেশি হার।', 'inv.units': 'ইউনিট', 'inv.amount': 'আপনার বিনিয়োগ', 'inv.rate': 'বার্ষিক রিটার্ন', 'inv.fp': '11% পর্যন্ত', 'inv.fpB': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত, বছরে',
  'pro.tag': 'প্রকল্পের বিবরণ', 'pro.title': 'লেকের পাশে পাঁচ তারকা ঠিকানা।', 'pro.lede': 'পূর্বাচল ডিপ্লোম্যাটিক জোন ও সেক্টর 27-এর কাছে লেকমুখী জোড়া টাওয়ার হোটেল ও শপিং কমপ্লেক্স।', 'pro.f1b': 'হোটেল টাওয়ার ও তলা', 'pro.f2b': 'প্রতি টাওয়ারে কক্ষ, প্রতি তলায় 20টি', 'pro.f3b': 'বেস বিল্ডিংয়ের তলা ও 2টি বিজনেস সেন্টার তলা', 'pro.f4b': 'কার পার্কিং স্পেস, 2টি বেসমেন্ট তলায় দুই ধাপের সুবিধা', 'pro.f5b': 'বর্গফুট বেস ফুটপ্রিন্ট, 250 × 420 ফুট', 'pro.f6b': 'হেলিপ্যাড, প্রতি টাওয়ারে একটি, অনুমোদন সাপেক্ষে',
  'pro.m1': 'টাওয়ার', 'pro.m1b': '1–16 তলা', 'pro.c1': 'অতিথি কক্ষ, 20 × 20 ফুট', 'pro.c1b': 'কিং বা টুইন, লেকের দৃশ্য ও 9.5 ফুট তলার উচ্চতা।', 'pro.m2': 'বেস বিল্ডিং', 'pro.m2b': 'সর্বোচ্চ তলা', 'pro.c2': 'ইনফিনিটি পুল ও জিম', 'pro.c2b': 'লেকমুখী পুল ডেক, লাউঞ্জ, চেঞ্জিং রুম ও ফিটনেস ক্লাব।', 'pro.m3': 'শেয়ার্ড প্রথম তলা', 'pro.m3b': 'দুই টাওয়ার', 'pro.c3': 'ডাইনিং ও কনফারেন্স', 'pro.c3b': 'দুটি ডাইনিং হল, কফি শপ, 20–50 জনের কনফারেন্স রুম ও নামাজের ঘর।',
  'in.tag': 'ভবন ঘুরে দেখুন', 'in.title': 'আপনার জীবনের সাথে মানানসই অংশটি খুঁজুন।', 'in.lede': 'হোটেল টাওয়ার, শপিং পোডিয়াম ও বিজনেস সেন্টার, সব এক লেকপাড়ের ঠিকানায়।', 'in.1': 'হোটেল টাওয়ার', 'in.1b': 'দুটি 16 তলা পাঁচ তারকা টাওয়ার', 'in.2': 'শপিং পোডিয়াম', 'in.2b': 'দোকান, ব্যাংক, চিকিৎসা, ফার্মেসি, কিডস জোন', 'in.3': 'বিজনেস সেন্টার', 'in.3b': 'দুই তলা অফিস ও মিটিং স্যুট',
  'path.tag': 'দুটি আলাদা পথ', 'path.title': 'দুটি অপশন। প্রতিটিতে ঠিক কী পাবেন, পরিষ্কারভাবে জানুন।', 'path.aEb': 'কোম্পানিতে বিনিয়োগ', 'path.a': 'আপনি পাবলিক লিমিটেড কোম্পানিতে বিনিয়োগ করছেন।', 'path.a1': '৳10,000 থেকে, ৳10,000-এর ইউনিটে', 'path.a2': 'বিনিয়োগের পরিমাণ অনুযায়ী বছরে 9%, 10% বা 11%', 'path.a3': 'প্রকল্প সম্পন্ন হলে রিটার্ন বন্ধ', 'path.a4': 'প্রকল্পের সম্পত্তিতে মালিকানা নেই', 'path.bEb': 'সম্পত্তির মালিকানা', 'path.b': 'আপনি ঢাকায় প্রকৃত সম্পত্তির মালিক হচ্ছেন।', 'path.b1': 'প্রতি শেয়ার ৳4,95,000', 'path.b2': 'প্রতি শেয়ারে সম্পত্তির 50 বর্গফুট, প্রায় 0.020 ডেসিমাল', 'path.b3': 'ম্যানেজমেন্ট নির্ধারিত 9%–11% বার্ষিক হালাল মুনাফা বণ্টন', 'path.b4': 'প্রকল্প সম্পন্ন হয়ে কার্যক্রম চালুর পর মুনাফা শুরু',
  'own.tag': 'সম্পত্তির বিবরণ', 'own.title': 'ঢাকায় বাস্তব সম্পত্তির মালিক হোন।', 'own.lede': 'কিস্তিতে দিন, অথবা একবারে দিয়ে 10% সাশ্রয় করুন।', 'own.shares': 'প্রপার্টি শেয়ার', 'own.sqft': 'সম্পত্তি', 'unit.sqft': 'বর্গফুট', 'own.decimal': 'আনুমানিক ডেসিমাল', 'own.reg': 'নিয়মিত মূল্য', 'own.up': 'একবারে পরিশোধে (10% ছাড়)', 'own.inst': 'নিয়মিত মূল্যে কিস্তিতে পরিশোধের সুবিধা আছে।', 'own.cta': 'প্রপার্টি শেয়ার সংরক্ষণ করুন', 'own.park': 'কার পার্কিং স্পেস, দুই ধাপের সুবিধা',
  'lg.tag': '৳2 কোটি থেকে ৳5 কোটি', 'lg.title': 'বড় বিনিয়োগকারীদের জন্য।', 'lg.lede': 'বুকিংয়ের সময় বরাদ্দ জমির পাশাপাশি ডিরেক্টর অব সেলস হিসেবে যোগ দিন।', 'lg.1': 'ডিরেক্টর অব সেলস হিসেবে যুক্ত হবেন', 'lg.2': 'টেবিল ও চেয়ারসহ এক্সক্লুসিভ প্রিমিয়াম অফিস স্পেস', 'lg.3': 'প্রকল্পের শেয়ার বিক্রয়ের দায়িত্ব', 'lg.4': 'এই দায়িত্বের জন্য মাসিক পারিশ্রমিক', 'lg.5': 'বিক্রি করা শেয়ারে বিক্রয় কমিশন', 'lg.6': 'বিক্রয়ের জন্য 50–100 শেয়ার, চাইলে আরও', 'lg.7': 'প্রকল্প সম্পন্নের পর 9%–11% বার্ষিক হালাল ইনসেনটিভ', 'lg.8': 'এই ওয়েবসাইটে তালিকাভুক্তি', 'lg.cta': 'সেলস টিমের সাথে কথা বলুন',
  'club.tag': 'শেয়ারহোল্ডারদের জন্য', 'club.f1': 'কারা ঢুকতে পারবেন', 'club.f1b': 'প্রত্যেক প্রপার্টি শেয়ারহোল্ডার। আপনার শেয়ারই আপনার সদস্যপদ।', 'club.f2': 'আমাদের পক্ষ থেকে', 'club.f2b': 'শেয়ারহোল্ডারদের জন্য কমপ্লিমেন্টারি চা ও কফি।', 'club.f3': 'কোথায়', 'club.f3b': 'পূর্বাচলে লেকের পাশে, লেকসাইড প্যাভিলিয়নের ভেতরেই।', 'club.note': 'ক্লাবের আরও বিস্তারিত ম্যানেজমেন্ট জানাবে।', 'club.title': 'লেকসাইড ক্লাব।', 'club.lede': 'আপনার শেয়ারই খুলে দেয় দরজা, আর চা ও কফি আমাদের পক্ষ থেকে।',
  'st.tag': 'লাইভ অবস্থা',  'st.title': 'বর্তমান কাজের আপডেট', 'of.tag': 'লাকি কাস্টমার', 'of.dTitle': 'শুধুমাত্র আপনার জন্য একটি বিশেষ অফার।', 'of.dLede': 'আপনি আমাদের লাকি কাস্টমারদের একজন হিসেবে নির্বাচিত হয়েছেন। আপনার নাম আর ফোন নম্বর দিন, আমাদের টিমের একজন আপনাকে কল করে আপনার বিনিয়োগ বা প্রপার্টি শেয়ারের জন্য বিশেষ অফারের ব্যবস্থা করবেন। এই অফার শুধু আপনার জন্য, সাইটের কোথাও প্রকাশ করা হয় না।', 'of.cta': 'আমার অফার নিয়ে কল করুন', 'of.ok': 'আমাদের টিম শিগগিরই আপনার অফার নিয়ে কল করবে।', 'st.overall': 'সামগ্রিক অগ্রগতি', 'st.sample': 'নমুনা অবস্থা। মাসিক প্রকৌশলী প্রতিবেদন শুরু হলে প্রকৃত তথ্য আসবে। নির্মাণের ছবিগুলো পরিকল্পিত ধারা, সম্পন্ন কাজ নয়।', 'st.updated': 'হালনাগাদ', 'st.c1': 'পাইলিং ও বেসমেন্ট', 'st.c2': 'পোডিয়াম ও টাওয়ার কোর', 'st.c3': 'টপড আউট, ফাসাদ বসছে',
  s1: 'অনুমোদন, সাইট প্রস্তুতি, মাটি পরীক্ষা', s2: 'পাইলিং ও পাইল ক্যাপ', s3: 'খনন, রিটেইনিং ওয়াল, পানি নিষ্কাশন', s4: 'বেসমেন্ট কাঠামো B2, B1', s5: 'পোডিয়াম কাঠামো ও ট্রান্সফার স্ল্যাব', s6: 'টাওয়ার A ও B কাঠামো', s7: 'ভবন সার্ভিস, লিফট', s8: 'ফাসাদ ও আবরণ', s9: 'অভ্যন্তরীণ ফিনিশ ও ফিট-আউট', s10: 'বাহ্যিক কাজ, পরীক্ষা, হস্তান্তর',
  'fomo.tag': 'কেন আগে বিনিয়োগ করবেন', 'fomo.title': 'আজকের দাম: প্রতি শেয়ার ৳4,95,000।', 'fomo.lede': 'শেয়ারের দাম দিন দিন বাড়ছে। আজকের দামে কিনতে আগেই বিনিয়োগ করুন, একবারে পরিশোধে 10% সাশ্রয় করুন।', 'fomo.today': 'আজ প্রতি শেয়ারের মূল্য', 'fomo.price': '৳4,95,000', 'fomo.up': 'একবারে পরিশোধে ৳4,45,500',
  'pap.tag': 'পরিষ্কার কাগজপত্র', 'pap.title': 'প্রতিটি ধাপে স্পষ্ট কাগজপত্র।', 'pap.lede': 'সম্পত্তি ক্রেতারা বাংলাদেশের ক্রয় ধাপগুলো অনুসরণ করেন, যা আপনার ড্যাশবোর্ডে একে একে দেখা যায়।', 'pap.1': 'বুকিং ও বরাদ্দ', 'pap.2': 'দলিল যাচাই ও রাজউক অনুমোদন', 'pap.3': 'নিবন্ধিত বায়নানামা', 'pap.4': 'সাফ-কবলা ও নিবন্ধন', 'pap.5': 'নামজারি ও হস্তান্তর',
  'mg.tag': 'ম্যানেজমেন্ট', 'mg.title': 'আপনার বিনিয়োগ কারা দেখাশোনা করেন।', 'mg.t1': 'নির্মাণ', 'mg.t2': 'পরিচালনা', 'mg.t3': 'প্রতিবেদন', 'mg.h1': 'এক দল গড়ে তোলে।', 'mg.p1': 'স্থপতি, কাঠামো প্রকৌশলী ও হোটেল অপারেটরকে নিয়ে এক নকশায় লেকসাইড প্যাভিলিয়ন ম্যানেজমেন্ট সম্পত্তিটি নির্মাণ করে। ক্লায়েন্ট নিশ্চিত করলে নামগুলো প্রকাশিত হবে।', 'mg.h2': 'একই দল পরিচালনা করে।', 'mg.p2': 'ম্যানেজমেন্ট সম্পত্তি পরিচালনা ও রক্ষণাবেক্ষণ করে এবং সব কাগজপত্র প্রস্তুত করে, তাই আপনার যোগাযোগ এক দলের সাথেই।', 'mg.h3': 'প্রতিবেদন আপনি দেখেন।', 'mg.p3': 'প্রতি মাসে একজন স্বাধীন প্রকৌশলীর প্রতিবেদন প্রতিটি বিনিয়োগকারীর কাছে প্রকাশিত হয়, আর এই পাতার অগ্রগতির সংখ্যা সেখান থেকেই আসে।',
  'rev.tag': 'গ্রাহকদের মতামত', 'rev.title': 'প্রথম দিকের বিনিয়োগকারীদের প্রিয়।', 'rev.proof': 'প্রথম দিকের বিনিয়োগকারী', 'rev.note': 'ঢাকা, চট্টগ্রাম ও রাজশাহী থেকে',
  'lead.tag': 'যোগাযোগ করুন', 'lead.title': 'আপনার বিনিয়োগ নিয়ে আমাদের টিমের সঙ্গে কথা বলুন।', 'lead.lede': 'আপনার নাম ও নম্বর দিন, আমাদের দল যোগাযোগ করবে।', 'lead.name': 'পুরো নাম', 'lead.phone': 'ফোন নম্বর', 'lead.interest': 'আমি আগ্রহী', 'lead.i1': '৳10,000 বিনিয়োগে', 'lead.i2': 'প্রপার্টি শেয়ারে', 'lead.i3': 'বড় বিনিয়োগকারী, ৳2 থেকে ৳5 কোটি', 'lead.cta': 'কল পেতে অনুরোধ করুন', 'lead.email': 'ইমেইল', 'lead.okT': 'আপনার তথ্য পেয়েছি।', 'lead.err': 'অনুগ্রহ করে নাম, ফোন নম্বর ও সঠিক ইমেইল দিন।', 'lead.ok': 'আমরা শিগগিরই আপনার সাথে যোগাযোগ করব। ইতিমধ্যে অ্যাকাউন্ট খুলে ঘুরে দেখতে পারেন।', 'lead.next': 'অ্যাকাউন্ট খুলুন',
  'foot.old': 'বর্তমান ডিজাইন', 'foot.leaflet': 'সম্পূর্ণ লিফলেট দেখুন', 'foot.soon': 'কামিং সুন পেজ', 'foot.blurb': 'পূর্বাচল, ঢাকায় লেকের পাশে পাঁচ তারকা জোড়া টাওয়ার হোটেল ও শপিং কমপ্লেক্স। ৳10,000 থেকে বিনিয়োগ করুন, অথবা ৳445,500 থেকে প্রকৃত সম্পত্তির মালিক হোন।', 'foot.addr': 'পূর্বাচল নিউ টাউন, ঢাকা, বাংলাদেশ', 'foot.h1': 'বিনিয়োগ', 'foot.l1': '৳10,000 অপশন', 'foot.l2': 'প্রপার্টি শেয়ার', 'foot.l3': 'বড় বিনিয়োগকারী', 'foot.l4': 'দুটি অপশনের তুলনা', 'foot.l5': 'ব্রোশিওর ও নির্দেশিকা', 'foot.h2': 'প্রকল্প', 'foot.l6': 'প্রকল্পের বিবরণ', 'foot.l7': 'ভবন ঘুরে দেখুন', 'foot.l8': 'নির্মাণের অবস্থা', 'foot.l9': 'ম্যানেজমেন্ট', 'foot.l10': 'প্রশ্ন', 'foot.h3': 'অ্যাকাউন্ট', 'foot.l11': 'অ্যাকাউন্ট খুলুন', 'foot.l12': 'কল পেতে অনুরোধ করুন', 'foot.privacy': 'গোপনীয়তা', 'foot.terms': 'শর্তাবলি', 'foot.risk': 'ঝুঁকি প্রকাশ', 'foot.note': 'লেকসাইড প্যাভিলিয়ন একটি উন্নয়নাধীন ধারণা। সব ছবি শিল্পীর কল্পনা এবং নির্মিত ভবন ভিন্ন হতে পারে। দেখানো হারগুলো প্রতিটি অপশনের শর্ত, নিশ্চয়তা নয়। অফারগুলো বাংলাদেশের প্রযোজ্য বিধি ও আইনি অনুমোদন সাপেক্ষে।',
  'chat.title': 'লেকসাইড টিম',
  'tr.1': 'হালাল আয়', 'tr.2': 'বছরে 11% পর্যন্ত', 'tr.3': 'ঢাকায় প্রকৃত সম্পত্তি', 'tr.4': 'কিস্তির সুবিধা', 'tr.5': 'পরিষ্কার কাগজপত্র', 'tr.6': 'মাসিক প্রকৌশলী প্রতিবেদন',
  'why.tag': 'কেন লেকসাইড প্যাভিলিয়ন', 'why.title': 'রাজধানীতে একটি বাস্তব সম্পদ, যার আয় আপনি বুঝিয়ে বলতে পারেন।', 'why.lede': 'ঢাকায় জমি দুর্লভ, আর পূর্বাচলেই শহর বাড়ছে। এটি তার একটি অংশ ধরে রাখার আপনার উপায়।', 'why.1': 'ঢাকায় প্রকৃত সম্পত্তির মালিক হোন', 'why.1b': 'প্রতিটি প্রপার্টি শেয়ারে রাজধানীর লেকপাড়ের পাঁচ তারকা কমপ্লেক্সের 50 বর্গফুট, আপনার নামে।', 'why.2': 'বছরে 11% পর্যন্ত আয়', 'why.2b': 'কোম্পানির বিনিয়োগকারীরা প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে 9%–11% পান। প্রপার্টি শেয়ারহোল্ডাররা হোটেল চালু হলে বছরে 9%–11% পান।', 'why.3': 'হালাল আয়', 'why.3b': 'মুনাফা আসে একটি চালু হোটেল ও শপিং কমপ্লেক্স থেকে, যা হালাল আয় হিসেবে আপনার সাথে ভাগ করা হয়।', 'why.4': 'ছোট করে শুরু, বা 10% সাশ্রয়', 'why.4b': '৳10,000 দিয়ে শুরু করুন, প্রপার্টি শেয়ার কিস্তিতে নিন, অথবা একবারে পরিশোধ করে ৳49,500 সাশ্রয় করুন।',
  'how.tag': 'কীভাবে কাজ করে', 'how.title': 'সাইন-আপ থেকে প্রথম রিটার্ন, তিন ধাপে।', 'how.cta': 'অ্যাকাউন্ট খুলুন', 'how.1': 'নিবন্ধন ও যাচাই', 'how.1b': 'মোবাইল নম্বর দিয়ে সাইন আপ করুন, এনআইডি বা পাসপোর্টে কেওয়াইসি সম্পন্ন করুন, নমিনি যোগ করুন।', 'how.2': 'ইউনিট বা শেয়ার বেছে নিন', 'how.2b': 'কোম্পানিতে ৳10,000-এর ইউনিট, অথবা ৳4,95,000-এর প্রপার্টি শেয়ার নিন, বিকাশ, নগদ, কার্ড বা ব্যাংকে পরিশোধ করুন।', 'how.3': 'ড্যাশবোর্ডে অনুসরণ করুন', 'how.3b': 'একই ইনভেস্টর ড্যাশবোর্ডে নির্মাণ, কাগজপত্র ও আপনার রিটার্ন দেখুন, মাসিক প্রকৌশলী প্রতিবেদনসহ।',
  'faq.tag': 'প্রশ্ন', 'faq.title': 'প্রায়ই জিজ্ঞাসা। সহজ উত্তর।', 'faq.lede': 'আরও কিছু জানতে চ্যাটে জিজ্ঞেস করুন বা নিচে নম্বর দিন।', 'faq.q1': 'সর্বনিম্ন কত বিনিয়োগ করা যায়?', 'faq.a1': '৳10,000, কোম্পানি বিনিয়োগের এক ইউনিট। যখন খুশি ৳10,000-এর ইউনিট যোগ করতে পারেন, ৳4,90,000 পর্যন্ত।', 'faq.q2': 'রিটার্ন কি নিশ্চিত?', 'faq.a2': 'না। দেখানো হারগুলো প্রতিটি অপশনের শর্ত, নিশ্চয়তা নয়। প্রপার্টি শেয়ারের মুনাফা 9%–11% সীমার মধ্যে ম্যানেজমেন্ট নির্ধারণ করে এবং তা শুরু হয় প্রকল্প সম্পন্ন হয়ে চালু হওয়ার পর।', 'faq.q3': 'দুটি অপশনের পার্থক্য কী?', 'faq.a3': '৳10,000 অপশন কোম্পানিতে বিনিয়োগ: প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে 9%–11%, সম্পত্তির মালিকানা নেই, সম্পন্নের পর রিটার্ন নেই। প্রপার্টি শেয়ার হলো সম্পত্তির 50 বর্গফুটের মালিকানা, হোটেল চালু হলে বছরে 9%–11% মুনাফাসহ।', 'faq.q4': 'প্রপার্টি শেয়ার কি কিস্তিতে নেওয়া যায়?', 'faq.a4': 'হ্যাঁ। ৳4,95,000 নিয়মিত মূল্যে কিস্তির সুবিধা আছে। পুরো টাকা একবারে দিলে 10% ছাড়ে শেয়ারের মূল্য ৳4,45,500।', 'faq.q5': 'আমি বিদেশে থাকি। বিনিয়োগ করতে পারব?', 'faq.a5': 'হ্যাঁ। প্রবাসী বাংলাদেশিরা পাসপোর্টে কেওয়াইসি সম্পন্ন করে ব্যাংকিং চ্যানেলে বিনিয়োগ করেন।', 'faq.q6': 'নির্মাণ কীভাবে অনুসরণ করব?', 'faq.a6': 'এই পাতার ও আপনার ড্যাশবোর্ডের লাইভ অবস্থা আসে মাসিক স্বাধীন প্রকৌশলী প্রতিবেদন থেকে।',
  'chat.sub': 'সাধারণত কয়েক মিনিটে উত্তর দেয়',  'chat.btn': 'চ্যাট করুন', 'news.nEb': 'পাবলিক নোটিশ', 'news.nTitle': 'দর্শনার্থী ও বিনিয়োগকারীদের জন্য', 'news.all': 'সব নোটিশ', 'news.tag': 'সর্বশেষ খবর', 'news.updated': 'হালনাগাদ', 'com.tag': 'আমাদের কমিউনিটি', 'com.title': 'একসাথে থাকলে এই প্রকল্প সফল হবেই।', 'com.lede': '৳10,000 থেকে ৳5 কোটি, প্রত্যেক বিনিয়োগকারী একটি ভবন ঘিরে একটি কমিউনিটির অংশ। আমরা প্রতিটি যোগাযোগের পথ খোলা রাখি আর প্রতিটি সংখ্যা সবার সামনে রাখি, কারণ সবার বিশ্বাস থাকলেই এটা কাজ করে।', 'com.1': 'এক কমিউনিটি', 'com.1b': 'বিনিয়োগকারী আর শেয়ারহোল্ডার সবাই একই নোটিশ বোর্ড, একই রিপোর্ট আর একই ড্যাশবোর্ড দেখেন। ছোট হোক বা বড়, সবাই একই খবর একই সময়ে পান।', 'com.notices': 'নোটিশগুলো পড়ুন →', 'com.2': 'সবসময় যোগাযোগে', 'com.2b': 'প্রশ্ন ফেলে রাখার দরকার নেই। হোয়াটসঅ্যাপে মেসেজ করুন, এখানেই চ্যাট করুন, অথবা কল ব্যাক চান। ড্যাশবোর্ডে সাপোর্ট টিকিট খুলতে পারবেন, আর প্রতিটি নোটিশ এসএমএস ও ইমেইলে পৌঁছে যায়।', 'com.chat': 'চ্যাট', 'com.call': 'কল করুন', 'com.3': 'স্বচ্ছতা', 'com.3eb': 'আমাদের অঙ্গীকার', 'com.3b': 'নির্মাণের অবস্থা, মাসিক ইঞ্জিনিয়ার রিপোর্ট, কাগজপত্রের চেকলিস্ট আর আজকের শেয়ারের দাম সবার জন্য প্রকাশিত। প্রতিটি নোটিশ রেকর্ডে থাকে, আর কাগজে নেই এমন কোনো প্রতিশ্রুতি দেওয়া হয় না।', 'com.status': 'লাইভ অবস্থা দেখুন →', 'com.ctaT': 'যারা লেকসাইড প্যাভিলিয়ন গড়ছেন, তাদের সাথে যুক্ত হোন।', 'com.join': 'কমিউনিটিতে যুক্ত হোন', 'foot.l9': 'খবর ও নোটিশ', 'foot.l10': 'কমিউনিটি', 'chat.ph': 'একটি বার্তা লিখুন', 'dt.tag': 'কোম্পানিতে বিনিয়োগ', 'sl.tag': '৳2 কোটি থেকে ৳5 কোটি', 'sl.title': 'সেলস টিমের সাথে কথা বলুন', 'sl.lede': 'নাম ও ফোন নম্বর দিন, ৳2 থেকে ৳5 কোটি বিনিয়োগ নিয়ে আমাদের সেলস টিম আপনাকে কল করবে।', 'sl.cta': 'সেলস টিমকে কল করতে বলুন', 'sl.err': 'অনুগ্রহ করে নাম ও ফোন নম্বর দিন।', 'sl.okT': 'ধন্যবাদ।', 'sl.ok': 'আমাদের সেলস টিম আপনার সাথে যোগাযোগ করবে।',
  'dl.tag': 'ডাউনলোড', 'dl.title': 'বিস্তারিত সাথে নিয়ে যান।', 'dl.lede': 'তিনটি সংক্ষিপ্ত পিডিএফ: ব্রোশিওর, বিনিয়োগকারী নির্দেশিকা ও কাগজপত্রের চেকলিস্ট।', 'dl.1': 'ব্রোশিওর', 'dl.1b': 'প্রকল্প, টাওয়ার আর বিনিয়োগের দুটি পথ।', 'dl.2': 'লেকসাইড প্যাভিলিয়ন বিনিয়োগকারী নির্দেশিকা', 'dl.2b': 'ইউনিট, শেয়ার, রিটার্ন ও সময়রেখা, সহজ ভাষায়।', 'dl.3': 'কাগজপত্রের চেকলিস্ট', 'dl.3b': 'প্রপার্টি শেয়ারের প্রতিটি নথি ও ধাপ, ক্রমানুসারে।', 'dl.btn': 'পিডিএফ ডাউনলোড',
  'gate.tag': 'ডাউনলোড', 'gate.lede': 'আপনার সাথে যোগাযোগের তথ্য দিন, পিডিএফ ডাউনলোড শুরু হবে।', 'gate.cta': 'এখনই ডাউনলোড করুন', 'gate.okT': 'আপনার ডাউনলোড শুরু হয়েছে।', 'gate.ok': 'শুরু না হলে', 'gate.link': 'এখানে ক্লিক করুন', 'gate.ok2': 'আমরাও যোগাযোগ করব।',
  'rg.tag': 'প্রপার্টি শেয়ার', 'rg.title': 'লেকসাইড প্যাভিলিয়নে বিনিয়োগ করতে নিবন্ধন করুন।', 'rg.lede': 'বিনামূল্যে অ্যাকাউন্ট খুলুন, এনআইডি বা পাসপোর্টে কেওয়াইসি সম্পন্ন করুন, আর ড্যাশবোর্ড থেকে আপনার প্রপার্টি শেয়ার সংরক্ষণ করুন।', 'rg.1': 'প্রতি শেয়ার ৳495,000, অথবা একবারে পরিশোধে ৳445,500', 'rg.2': 'ঢাকায় 50 বর্গফুট প্রকৃত সম্পত্তি, প্রায় 0.020 ডেসিমাল', 'rg.3': 'কিস্তিতে পরিশোধের সুবিধা আছে', 'rg.4': 'প্রকল্প সম্পন্নের পর ম্যানেজমেন্ট নির্ধারিত 9%–11% বার্ষিক হালাল মুনাফা', 'rg.5': 'লেকসাইড ক্লাবে প্রবেশাধিকার এবং হোটেল চালু হলে 2 রাত বিনামূল্যে থাকা', 'rg.cta': 'অ্যাকাউন্ট খুলুন', 'rg.signin': 'আমার অ্যাকাউন্ট আছে',
  'dt.title': '৳10,000 অপশন', 'dt.a': 'বিনিয়োগের পরিমাণ', 'dt.b': 'বার্ষিক রিটার্ন', 'dt.r1': '৳10,000–৳1,00,000', 'dt.v1': 'বছরে 9%', 'dt.r2': '৳1,10,000–৳2,30,000', 'dt.v2': 'বছরে 10%', 'dt.r3': '৳2,40,000–৳4,90,000', 'dt.v3': 'বছরে 11%', 'dt.1': 'ন্যূনতম ভেস্টিং সময়কাল: 1 বছর', 'dt.2': 'মেয়াদপূর্তি: 3 বছর', 'dt.3': 'রিটার্ন শুধু প্রকল্প সম্পন্ন হওয়া পর্যন্ত', 'dt.4': 'এই অপশন প্রকল্পের সম্পত্তিতে মালিকানা দেয় না, তাই সম্পন্ন হওয়ার পর আর কোনো রিটার্ন নেই',
};
const en = {
  s1: 'Approvals, site setup, soil test', s2: 'Piling and pile caps', s3: 'Excavation, retaining walls, dewatering', s4: 'Basement structure B2, B1', s5: 'Podium structure and transfer slab', s6: 'Tower A and B structure', s7: 'Building services, lifts', s8: 'Façade and envelope', s9: 'Interior finishes and fit-out', s10: 'External works, testing, handover', 'st.updated': 'Updated', 'hero.pause': 'Pause', 'hero.play': 'Play',
};
const QA = {
  en: [
    ['What is the minimum?', '৳10,000, which is one unit of the company investment.'],
    ['What return can I earn?', '9%, 10% or 11% a year by amount invested, until the project is completed.'],
    ['How do I own property?', 'Buy a property share at ৳495,000. Each gives you 50 sq ft of the property, approx. 0.020 decimal.'],
    ['Can I pay in installments?', 'Yes, an installment option is available. Paying upfront saves 10%, bringing a share to ৳445,500.'],
  ],
  bn: [
    ['সর্বনিম্ন কত?', '৳10,000, যা কোম্পানি বিনিয়োগের এক ইউনিট।'],
    ['কত রিটার্ন পাব?', 'বিনিয়োগের পরিমাণ অনুযায়ী বছরে 9%, 10% বা 11%, প্রকল্প সম্পন্ন হওয়া পর্যন্ত।'],
    ['সম্পত্তির মালিক হব কীভাবে?', '৳4,95,000 মূল্যে প্রপার্টি শেয়ার কিনুন। প্রতিটিতে সম্পত্তির 50 বর্গফুট, প্রায় 0.020 ডেসিমাল।'],
    ['কিস্তিতে দেওয়া যাবে?', 'হ্যাঁ, কিস্তির সুবিধা আছে। একবারে পরিশোধে 10% সাশ্রয়, শেয়ারপ্রতি ৳4,45,500।'],
  ],
};
// Reviews: example people and quotes supplied for the preview; replace with real ones before launch.
const REVIEWS = [
  { avatar: '/img/avatar-04-256.webp', photo: '/img/pano-lakefront-day-1280.webp',
    en: { name: 'Rezaul Karim', role: 'Businessman · Dhaka', head: '"A landmark in one address"', text: 'I have watched Purbachal grow for fifteen years and waited for a project worth putting my name on. Lakeside Pavilion is that project: a five-star hotel, a shopping destination and the lake at the doorstep, all in one address. I took two property shares and paid upfront for the 10% discount; the paperwork was finished in one sitting. With the monthly engineer\'s report in my dashboard I never have to call anyone to know what happened on site.' },
    bn: { name: 'রেজাউল করিম', role: 'ব্যবসায়ী · ঢাকা', head: '"এক ঠিকানায় এক ল্যান্ডমার্ক"', text: 'পনেরো বছর ধরে পূর্বাচলকে বেড়ে উঠতে দেখেছি, আর এমন একটা প্রকল্পের অপেক্ষায় ছিলাম যেখানে নিজের নাম রাখা যায়। লেকসাইড প্যাভিলিয়ন সেই প্রকল্প: পাঁচ তারকা হোটেল, শপিং ডেস্টিনেশন আর দোরগোড়ায় লেক, সব এক ঠিকানায়। দুটো প্রপার্টি শেয়ার নিয়েছি, 10% ছাড়ের জন্য একবারে পরিশোধ করেছি, কাগজপত্র এক বৈঠকেই শেষ। ড্যাশবোর্ডে মাসিক ইঞ্জিনিয়ার রিপোর্ট থাকায় সাইটে কী হলো জানতে কাউকে ফোন করতে হয় না।' } },
  { avatar: '/img/avatar-03-256.webp', photo: '/img/hands-phone-lake-1280.webp',
    en: { name: 'Farzana Akter', role: 'Doctor · Chattogram', head: '"Clear from the first screen"', text: 'I am not an investor by habit, so I started small: three units of the ৳10,000 option. What gave me confidence was how clearly everything is laid out. Which option gives ownership and which does not, when returns start and when they stop, floor by floor what is being built. I asked four questions in the chat and got straight answers, not sales talk. Six months in, I have added units twice.' },
    bn: { name: 'ফারজানা আক্তার', role: 'চিকিৎসক · চট্টগ্রাম', head: '"প্রথম স্ক্রিন থেকেই পরিষ্কার"', text: 'অভ্যাসে আমি বিনিয়োগকারী নই, তাই ছোট করে শুরু করেছি: ৳10,000 অপশনে তিন ইউনিট। আস্থা পেয়েছি সবকিছু কত পরিষ্কারভাবে সাজানো, তা দেখে। কোন অপশনে মালিকানা আছে আর কোনটায় নেই, রিটার্ন কবে শুরু আর কবে শেষ, তলা ধরে ধরে কী তৈরি হচ্ছে। চ্যাটে চারটা প্রশ্ন করেছিলাম, সোজা উত্তর পেয়েছি, বিক্রির কথা নয়। ছয় মাসে দুবার ইউনিট বাড়িয়েছি।' } },
  { avatar: '/img/avatar-05-256.webp', photo: '/img/paperwork-desk-1280.webp',
    en: { name: 'Shirin Sultana', role: 'Retired banker · Rajshahi', head: '"Structure before pictures"', text: 'After thirty years in banking I read the structure before the pictures. Here the structure is clear: a public limited company, a separate property share with a defined 50 sq ft per share, a published price, a written profit-sharing range, and no promise that is not on paper. I went through the paperwork checklist line by line with my son before we booked a share in his name. It is the first project where I did not have to ask for a document twice.' },
    bn: { name: 'শিরিন সুলতানা', role: 'অবসরপ্রাপ্ত ব্যাংকার · রাজশাহী', head: '"ছবির আগে কাঠামো"', text: 'ত্রিশ বছর ব্যাংকে কাটিয়ে আমি ছবির আগে কাঠামো পড়ি। এখানে কাঠামোটা পরিষ্কার: একটি পাবলিক লিমিটেড কোম্পানি, আলাদা প্রপার্টি শেয়ার যেখানে প্রতি শেয়ারে 50 বর্গফুট নির্ধারিত, প্রকাশিত দাম, লিখিত মুনাফা ভাগের পরিসর, আর কাগজে নেই এমন কোনো প্রতিশ্রুতি নেই। ছেলের নামে শেয়ার বুক করার আগে কাগজপত্রের চেকলিস্ট লাইন ধরে ধরে তার সাথে মিলিয়েছি। এটাই প্রথম প্রকল্প যেখানে কোনো কাগজ দুবার চাইতে হয়নি।' } },
];

let lang = 'en';
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = (n, opts) => n.toLocaleString('en-US', opts);   // English digits in both languages
const taka = n => '৳' + num(n);
const say = key => (lang === 'bn' ? bn[key] : en[key]) || key;

function setLang(next) {
  lang = next === 'bn' ? 'bn' : 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.textContent;
    el.textContent = lang === 'bn' && bn[el.dataset.t] ? bn[el.dataset.t] : el.dataset.en;
  });
  $('lang').textContent = $('lang-m').textContent = lang === 'bn' ? 'English' : 'বাংলা';
  try { localStorage.setItem('lp:lang', lang); } catch {}
  renderAll();
}

// Hero video: plays while the hero is on screen, pauses off screen and for reduced motion
const video = $('hero-video');
new IntersectionObserver(([e]) => { if (reduced) return; if (e.isIntersecting) video.play().catch(() => {}); else video.pause(); }, { threshold: .1 }).observe(video);
if (reduced) video.pause();

// Hero path selector: slides between the three options, auto-advances every 5 s, pauses on hover or focus
const heroTabs = [...document.querySelectorAll('#hero-bar [role="tab"]')];
let heroIx = 0, heroTimer = null, heroHold = false;
function showHero(i) {
  heroIx = (i + 3) % 3;
  $('hero-track').style.transform = `translateX(-${heroIx * 100}%)`;
  heroTabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === heroIx)); $(t.getAttribute('aria-controls')).setAttribute('aria-hidden', String(k !== heroIx)); });
  [...$('hero-dots').children].forEach((d, k) => d.classList.toggle('is-on', k === heroIx));
}
const heroStart = () => { clearInterval(heroTimer); heroTimer = null; if (!reduced && !heroHold && !document.hidden) heroTimer = setInterval(() => showHero(heroIx + 1), 5000); };
heroTabs.forEach((t, k) => t.addEventListener('click', () => { showHero(k); heroStart(); }));
['mouseenter', 'focusin', 'touchstart'].forEach(ev => $('hero-bar').addEventListener(ev, () => { heroHold = true; clearInterval(heroTimer); }, { passive: true }));
['mouseleave', 'focusout'].forEach(ev => $('hero-bar').addEventListener(ev, () => { heroHold = false; heroStart(); }));
document.addEventListener('visibilitychange', heroStart);
heroStart();

// ৳10,000 units
let units = 1;
const rateFor = amount => amount <= 100000 ? 9 : amount <= 230000 ? 10 : 11;
function renderUnits() {
  const a = units * 10000, r = rateFor(a);
  $('u-n').textContent = num(units);
  $('u-amount').textContent = taka(a);
  $('u-rate').textContent = num(r) + '%';
  document.querySelectorAll('.tiers button').forEach(s => { const on = Number(s.dataset.tier) === r; s.classList.toggle('is-on', on); s.setAttribute('aria-pressed', String(on)); });
  document.querySelector('#units [data-step="-1"]').disabled = units <= 1;
  document.querySelector('#units [data-step="1"]').disabled = units >= 49;
}
// Clicking a tier sets the units to the first amount in that tier
document.querySelectorAll('.tiers button').forEach(b => b.addEventListener('click', () => { units = Number(b.dataset.units); renderUnits(); }));
document.querySelectorAll('#units [data-step]').forEach(b => b.addEventListener('click', () => { units = Math.min(49, Math.max(1, units + Number(b.dataset.step))); renderUnits(); }));

// Property shares
let shares = 1;
function renderShares() {
  $('s-n').textContent = num(shares);
  $('s-sqft').textContent = num(shares * 50);
  $('s-dec').textContent = num(shares * 0.02, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  $('s-reg').textContent = taka(shares * 495000);
  $('s-up').textContent = taka(shares * 445500);
  document.querySelector('#shares [data-step="-1"]').disabled = shares <= 1;
}
document.querySelectorAll('#shares [data-step]').forEach(b => b.addEventListener('click', () => { shares = Math.max(1, shares + Number(b.dataset.step)); renderShares(); }));

// Live status: edit /v2/status.json to update this section without touching the page
let status = null;
function renderStatus() {
  if (!status) return;
  $('st-pct').textContent = num(status.overall);
  $('st-bar').style.width = status.overall + '%';
  $('st-updated').textContent = say('st.updated') + ': ' + new Date(status.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $('st-sample').hidden = !status.sample;
  $('stages').innerHTML = '';
  status.stages.forEach((s, i) => {
    const li = document.createElement('li');
    if (s.state === 'done') li.className = 'is-done';
    if (s.state === 'current') { li.className = 'is-current'; li.setAttribute('aria-current', 'step'); }
    const b = document.createElement('b'); b.textContent = num(i + 1);
    li.append(b, say(s.key));
    $('stages').append(li);
  });
}
fetch('/v2/status.json', { cache: 'no-store' }).then(r => r.json()).then(d => { status = d; renderStatus(); }).catch(() => { $('progress').hidden = true; });

// Reviews carousel: every slide is rendered, the track slides sideways to the current one
let review = 0;
function renderReview() {
  const track = $('rv-track');
  track.innerHTML = '';
  REVIEWS.forEach((r, i) => {
    const t = r[lang];
    const s = document.createElement('article'); s.className = 'testimonial__slide'; s.setAttribute('aria-hidden', String(i !== review));
    s.innerHTML = `<div class="testimonial__body"><div class="testimonial__who"><img class="ava" src="${r.avatar}" width="56" height="56" alt=""><div><strong></strong><span></span></div><span class="stars" aria-label="5 stars">★★★★★</span></div><h3></h3><p></p></div><img class="testimonial__img" src="${r.photo}" width="1280" height="853" loading="lazy" alt="">`;
    s.querySelector('strong').textContent = t.name; s.querySelector('.testimonial__who div span').textContent = t.role; s.querySelector('h3').textContent = t.head; s.querySelector('p').textContent = t.text;
    track.append(s);
  });
  $('rv-dots').innerHTML = REVIEWS.map((_, i) => `<i class="${i === review ? 'is-on' : ''}"></i>`).join('');
  track.style.transform = `translateX(-${review * 100}%)`;
}
function moveReview() {
  $('rv-track').style.transform = `translateX(-${review * 100}%)`;
  [...$('rv-track').children].forEach((s, i) => s.setAttribute('aria-hidden', String(i !== review)));
  [...$('rv-dots').children].forEach((d, i) => d.classList.toggle('is-on', i === review));
}
// Auto-advance every 7 s; pause while hovered, focused or off screen, and restart the gap after a manual click
let rvTimer = null, rvHover = false, rvSeen = false;
const rvStop = () => { clearInterval(rvTimer); rvTimer = null; };
const rvStart = () => { rvStop(); if (!reduced && rvSeen && !rvHover) rvTimer = setInterval(() => { review = (review + 1) % REVIEWS.length; moveReview(); }, 7000); };
const rvGo = d => { review = (review + REVIEWS.length + d) % REVIEWS.length; moveReview(); rvStart(); };
$('rv-prev').addEventListener('click', () => rvGo(-1));
$('rv-next').addEventListener('click', () => rvGo(1));
['mouseenter', 'focusin'].forEach(ev => $('testimonial').addEventListener(ev, () => { rvHover = true; rvStop(); }));
['mouseleave', 'focusout'].forEach(ev => $('testimonial').addEventListener(ev, () => { rvHover = false; rvStart(); }));
new IntersectionObserver(([e]) => { rvSeen = e.isIntersecting; rvStart(); }, { threshold: .3 }).observe($('testimonial'));
document.addEventListener('visibilitychange', () => document.hidden ? rvStop() : rvStart());

// Text chat with canned replies until a live agent or backend exists
function renderChat() {
  $('chat-log').innerHTML = '';
  $('chat-q').innerHTML = '';
  $('chat-input').placeholder = lang === 'bn' ? bn['chat.ph'] : 'Type a message';
  addMsg(lang === 'bn' ? 'আসসালামু আলাইকুম। লেকসাইড প্যাভিলিয়নে স্বাগতম। কী জানতে চান?' : 'Hello, and welcome to Lakeside Pavilion. What would you like to know?');
  QA[lang].forEach(([q, a]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = q;
    b.addEventListener('click', () => { addMsg(q, true); addMsg(a); });
    $('chat-q').append(b);
  });
}
const REPLY = { en: 'Thanks for your message. A team member will reply here, or leave your number in the form below and we will call you.', bn: 'আপনার বার্তার জন্য ধন্যবাদ। আমাদের একজন সদস্য এখানে উত্তর দেবেন, অথবা নিচের ফর্মে নম্বর দিন, আমরা কল করব।' };
$('chat-form').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('chat-input').value.trim(); if (!v) return;
  addMsg(v, true); $('chat-input').value = '';
  const t = document.createElement('p'); t.className = 'typing'; t.textContent = '•••'; $('chat-log').append(t); $('chat-log').scrollTop = 1e6;
  setTimeout(() => { t.remove(); addMsg(REPLY[lang]); }, 900);
});
function addMsg(text, me) {
  const p = document.createElement('p'); p.textContent = text; if (me) p.className = 'me';
  $('chat-log').append(p); $('chat-log').scrollTop = 1e6;
}
const toggleChat = open => { $('chat').hidden = !open; $('chat-open').setAttribute('aria-expanded', String(open)); if (open) $('chat-input').focus(); };
$('chat-open').addEventListener('click', () => toggleChat($('chat').hidden));
$('chat-close').addEventListener('click', () => toggleChat(false));
$('wa').href = $('wa-foot').href = $('com-wa').href = 'https://wa.me/' + WHATSAPP;

function renderAll() { renderUnits(); renderShares(); renderStatus(); renderReview(); renderChat(); renderNews(); renderToast(); }
// News and public notice: edit /v2/news.json to change this box without touching the page
let news = null;
function renderNews() {
  if (!news) return;
  const L = k => (lang === 'bn' && k.bn) ? k.bn : k.en;
  const n = news.notice;
  $('notice-box').innerHTML = `<time datetime="${n.date}">${fmtDate(n.date)}</time><strong>${L(n).title}</strong><span>${L(n).body}</span>`;
  $('news-items').innerHTML = news.items.map(it => `<li><a href="${it.link}"><time datetime="${it.date}">${fmtDate(it.date)}</time><div><strong>${L(it).title}</strong><span>${L(it).body}</span></div><i aria-hidden="true">→</i></a></li>`).join('');
  $('news-updated').textContent = fmtDate(news.updated);
}
const fmtDate = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
fetch('/v2/news.json', { cache: 'no-store' }).then(r => r.json()).then(d => { news = d; renderNews(); if (Array.isArray(d.toasts)) toastItems = [OFFER, ...d.toasts.map(t => ({ kind: 'news', ...t }))]; }).catch(() => { $('news').hidden = true; });



// Referral calculator: ৳1,000 per referral, no cap
const REF_GIFT = 1000;
const renderRefs = () => { const n = +$('refs').value; $('refs-n').textContent = num(n); $('refs-amt').textContent = '৳' + num(n * REF_GIFT); };
$('refs').addEventListener('input', renderRefs); renderRefs();

// Lead form: stored with the same key as the main site until a backend exists
$('lead').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  f.name.toggleAttribute('aria-invalid', !name); f.phone.toggleAttribute('aria-invalid', !phone); f.email.toggleAttribute('aria-invalid', !emailOk);
  const ok = name && phone && emailOk;
  $('lead-err').hidden = !!ok;
  if (!ok) return;
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push({ id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'v2', lang, name, phone, email, interest: f.interest.value }); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  f.hidden = true;
  $('lead-ok').hidden = false;
  requestAnimationFrame(() => $('lead-ok').classList.add('is-on'));
});

// Downloads: the PDF starts after a short form; the details are stored like any other lead
const DOCS = { brochure: { en: 'Brochure', bn: 'ব্রোশিওর', file: '/v2/docs/lakeside-pavilion-brochure.pdf' }, 'investor-guide': { en: 'Investor guide to Lakeside Pavilion', bn: 'লেকসাইড প্যাভিলিয়ন বিনিয়োগকারী নির্দেশিকা', file: '/v2/docs/lakeside-pavilion-investor-guide.pdf' }, 'paperwork-checklist': { en: 'Paperwork checklist', bn: 'কাগজপত্রের চেকলিস্ট', file: '/v2/docs/lakeside-pavilion-paperwork-checklist.pdf' } };
let currentDoc = 'brochure';
document.querySelectorAll('[data-dl]').forEach(b => b.addEventListener('click', () => {
  currentDoc = b.dataset.dl;
  $('gate-title').textContent = DOCS[currentDoc][lang];
  $('gate-form').hidden = false; $('gate-form').reset(); $('gate-err').hidden = true;
  $('gate-ok').hidden = true; $('gate-ok').classList.remove('is-on');
  openDialog('gate');
}));
$('gate-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  f.name.toggleAttribute('aria-invalid', !name); f.phone.toggleAttribute('aria-invalid', !phone); f.email.toggleAttribute('aria-invalid', !emailOk);
  const ok = name && phone && emailOk;
  $('gate-err').hidden = !!ok;
  if (!ok) return;
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push({ id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'v2', kind: 'download', file: currentDoc, lang, name, phone, email }); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  const url = DOCS[currentDoc].file;
  $('gate-link').href = url;
  const a = document.createElement('a'); a.href = url; a.download = ''; document.body.append(a); a.click(); a.remove();
  f.hidden = true; $('gate-ok').hidden = false;
  requestAnimationFrame(() => $('gate-ok').classList.add('is-on'));
});

// Talk to Sales: name and phone, stored as a lead for the sales team
document.querySelectorAll('[data-sales]').forEach(b => b.addEventListener('click', () => {
  $('sales-form').hidden = false; $('sales-form').reset(); $('sales-err').hidden = true;
  $('sales-ok').hidden = true; $('sales-ok').classList.remove('is-on');
  openDialog('sales');
}));
$('sales-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.trim();
  f.name.toggleAttribute('aria-invalid', !name); f.phone.toggleAttribute('aria-invalid', !phone);
  $('sales-err').hidden = !!(name && phone);
  if (!name || !phone) return;
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push({ id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'v2', kind: 'talk-to-sales', lang, name, phone }); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  f.hidden = true; $('sales-ok').hidden = false;
  requestAnimationFrame(() => $('sales-ok').classList.add('is-on'));
});


// Notifications: iOS banner on phones, Windows-style toast on desktop. Rotates through the lucky-customer
// offer and the news items in /v2/news.json ("toasts"). First one after 12 s or on scrolling past the hero,
// then every 45 s, at most 4 per visit. Add ?offer to the URL to show one at once.
const toast = $('offer');
const OFFER = { kind: 'offer', en: { title: 'A special offer for you', body: 'As a lucky customer, a special offer will be arranged just for you.', btn: 'Contact us' }, bn: { title: 'আপনার জন্য বিশেষ অফার', body: 'লাকি কাস্টমার হিসেবে শুধুমাত্র আপনার জন্য বিশেষ অফারের ব্যবস্থা করা হবে।', btn: 'যোগাযোগ করুন' } };
let toastItems = [OFFER], toastItem = OFFER, toastTimer = null, toastCount = 0, toastLoop = null;
const renderToast = () => { const t = toastItem[lang] || toastItem.en; $('offer-title').textContent = t.title; $('offer-body').textContent = t.body; $('offer-go').textContent = t.btn; };
const hideToast = () => { clearTimeout(toastTimer); if (toast.hidden) return; toast.classList.add('is-hiding'); setTimeout(() => { toast.hidden = true; toast.classList.remove('is-hiding'); }, 320); };
const pickToast = () => { if (toastCount === 0) return OFFER; const pool = toastItems.filter(i => i !== toastItem); return pool[Math.floor(Math.random() * pool.length)] || OFFER; };
const showToast = () => {
  if (!toast.hidden || toastCount >= 4) return;
  toastItem = pickToast(); renderToast(); toastCount++;
  toast.hidden = false; toastTimer = setTimeout(hideToast, 14000);
  if (!toastLoop) toastLoop = setInterval(showToast, 45000);
};
const firstToast = () => { if (toastCount) return; showToast(); };
if (new URLSearchParams(location.search).has('offer')) setTimeout(showToast, 800);
else { setTimeout(firstToast, 12000); addEventListener('scroll', () => { if (scrollY > innerHeight * .6) firstToast(); }, { passive: true }); }
$('offer-x').addEventListener('click', hideToast);
$('offer-test').addEventListener('click', () => { hideToast(); toastCount = Math.min(toastCount, 3); setTimeout(() => { if (toastCount >= 4) toastCount = 1; showToast(); }, 350); });  // temporary test button
let swipeY = 0;
toast.addEventListener('touchstart', e => { swipeY = e.touches[0].clientY; }, { passive: true });
toast.addEventListener('touchend', e => { if (swipeY - e.changedTouches[0].clientY > 40) hideToast(); }, { passive: true });
$('offer-go').addEventListener('click', () => { hideToast(); if (toastItem.kind === 'offer') openDialog('offer-dlg'); else if (toastItem.href) location.href = toastItem.href; });
$('offer-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.trim();
  f.name.toggleAttribute('aria-invalid', !name); f.phone.toggleAttribute('aria-invalid', !phone);
  $('offer-err').hidden = !!(name && phone);
  if (!name || !phone) return;
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push({ id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'v2', kind: 'lucky-offer', lang, name, phone }); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  f.hidden = true; $('offer-ok').hidden = false;
  requestAnimationFrame(() => $('offer-ok').classList.add('is-on'));
});

// Reveal once on entry, and count the fact numbers up once
const revealer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach(el => revealer.observe(el));
const counter = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; counter.unobserve(e.target);
  const el = e.target, end = Number(el.dataset.count); if (reduced || !end) return;
  const t0 = performance.now(), dur = 1100;
  const step = now => { const p = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = num(v); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .6 });
document.querySelectorAll('[data-count]').forEach(el => counter.observe(el));

// Nav, tabs, dialog
$('lang').addEventListener('click', () => setLang(lang === 'bn' ? 'en' : 'bn'));
$('lang-m').addEventListener('click', () => setLang(lang === 'bn' ? 'en' : 'bn'));
document.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => toggleChat(true)));
const setMenu = open => { $('nav-links').classList.toggle('is-open', open); $('menu').setAttribute('aria-expanded', String(open)); document.body.classList.toggle('menu-open', open); };
$('menu').addEventListener('click', () => setMenu(!$('nav-links').classList.contains('is-open')));
$('nav-links').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', e => { if (document.body.classList.contains('menu-open') && !e.target.closest('#nav')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
addEventListener('scroll', () => $('nav').classList.toggle('is-scrolled', scrollY > 40), { passive: true });
const links = [...document.querySelectorAll('#nav-links a')];
const seen = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) links.forEach(l => l.classList.toggle('is-on', l.hash === '#' + en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
links.forEach(l => { const t = document.querySelector(l.hash); if (t) seen.observe(t); });
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
tabs.forEach(t => { if (t.dataset.img) new Image().src = t.dataset.img; });
tabs.forEach(t => t.addEventListener('click', () => {
  tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); $(o.getAttribute('aria-controls')).hidden = !on; });
  const img = $('mg-img');
  if (t.dataset.img && img.getAttribute('src') !== t.dataset.img) {
    const swap = () => { img.src = t.dataset.img; img.classList.remove('is-fading'); };
    if (reduced) swap(); else { img.classList.add('is-fading'); setTimeout(swap, 250); }
  }
}));

// FAQ: animate open and close instead of jumping
document.querySelectorAll('.faqs details').forEach(d => {
  const sum = d.querySelector('summary'), body = d.querySelector('p');
  sum.addEventListener('click', e => {
    e.preventDefault();
    if (reduced) { d.open = !d.open; return; }
    if (d.classList.contains('is-anim')) return;
    d.classList.add('is-anim');
    if (d.open) {
      body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'ease' }).onfinish = () => { d.open = false; d.classList.remove('is-anim'); };
    } else {
      d.open = true;
      const hgt = body.offsetHeight;
      body.animate([{ height: '0px', opacity: 0 }, { height: hgt + 'px', opacity: 1 }], { duration: 300, easing: 'ease' }).onfinish = () => d.classList.remove('is-anim');
    }
  });
});
const openDialog = id => { toggleChat(false); document.querySelector('.float').hidden = true; $(id).classList.remove('is-closing'); $(id).showModal(); };
// Close with the exit animation: the native close (×, Escape, method="dialog") is intercepted and replayed after the animation
const closeDialog = d => {
  if (d.classList.contains('is-closing')) return;
  if (reduced) { d.close(); return; }
  d.classList.add('is-closing');
  d.addEventListener('animationend', () => { d.classList.remove('is-closing'); d.close(); }, { once: true });
};
['details', 'register', 'gate', 'sales'].forEach(id => {
  const d = $(id);
  d.addEventListener('close', () => { document.querySelector('.float').hidden = false; });
  d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(d); });
  d.querySelectorAll('form[method="dialog"]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); closeDialog(d); }));
  d.addEventListener('click', e => { if (e.target === d) closeDialog(d); });   // click on the backdrop
});
$('details-open').addEventListener('click', () => openDialog('details'));
$('card-open').addEventListener('click', () => openDialog('register'));

let saved = null;
try { saved = localStorage.getItem('lp:lang'); } catch {}
setLang(new URLSearchParams(location.search).get('lang') || saved || 'en');
