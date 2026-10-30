// New design for Lakeside Pavilion. Plain script, no scroll animation library.
// English lives in the markup; Bangla lives here. Elements carry data-t="key".
const WHATSAPP = '8800000000000';   // placeholder, same as the footer number on the main site

const bn = {
  'nav.invest': 'বিনিয়োগ', 'nav.project': 'প্রকল্প', 'nav.own': 'মালিকানা', 'nav.progress': 'অগ্রগতি', 'nav.management': 'ম্যানেজমেন্ট', 'nav.contact': 'যোগাযোগ', 'nav.signin': 'সাইন ইন',
  'cta.invest': 'এখনই বিনিয়োগ করুন', 'cta.3d': '৩ডি মডেল দেখুন', 'cta.details': 'বিস্তারিত দেখুন', 'cta.explore': 'ঘুরে দেখুন',
  'hero.tag': 'পূর্বাচল, ঢাকা', 'hero.title': 'ঢাকায় লেকের পাশে একটি বাস্তব সম্পদ।', 'hero.lede': '৳১০,০০০ থেকে বিনিয়োগ করে বছরে ১১% পর্যন্ত রিটার্ন নিন, অথবা প্রতি শেয়ারে ঢাকায় ৫০ বর্গফুট বাস্তব সম্পত্তির মালিক হোন। দুটি আলাদা অপশন, পূর্বাচলে লেকের পাশের একটি প্রকল্প।',
  'hero.proof': 'প্রথম দিকের বিনিয়োগকারীরা যুক্ত হচ্ছেন', 'hero.proofB': 'ঢাকা, চট্টগ্রাম ও প্রবাস থেকে', 'hero.cardEb': '★ বাছাই করা অপশন', 'hero.cardT': 'প্রপার্টি শেয়ার', 'hero.cardS': 'ঢাকায় ৫০ বর্গফুট প্রকৃত সম্পত্তি', 'hero.pause': 'বিরতি', 'hero.play': 'চালান',
  'hero.t1': 'বিনিয়োগ', 'hero.t2': 'মালিকানা', 'hero.t3': 'বড় বিনিয়োগকারী', 'hero.p1a': 'সর্বনিম্ন', 'hero.p1b': 'বার্ষিক রিটার্ন', 'hero.p1c': 'মেয়াদপূর্তি', 'hero.p1cv': '৩ বছর', 'hero.p2a': 'প্রতি শেয়ার', 'hero.p2b': 'আপনার মালিকানা', 'hero.p2bv': '৫০ বর্গফুট', 'hero.p2c': 'একবারে পরিশোধে', 'hero.p3a': 'পরিসর', 'hero.p3av': '৳২–৫ কোটি', 'hero.p3b': 'ভূমিকা', 'hero.p3bv': 'ডিরেক্টর অব সেলস', 'hero.p3c': '৳৫ কোটির বেশি', 'hero.p3cv': 'সেলস টিমের সাথে কথা বলুন',
  'opt.tag': 'বিনিয়োগের অপশন', 'opt.title': 'আপনি কীভাবে বিনিয়োগ করতে চান, বেছে নিন।', 'opt.lede': 'কোম্পানিতে বিনিয়োগ আর প্রপার্টি শেয়ার সম্পূর্ণ আলাদা দুটি অপশন। একটি বেছে নিন, অথবা দুটিই নিন।',
  'opt.c1Tag': '৳১০,০০০ থেকে', 'opt.c1': 'কোম্পানিতে বিনিয়োগ', 'opt.c1Loc': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে ৯%–১১% রিটার্ন, সম্পত্তির মালিকানা নেই', 'opt.c1s1': 'বছরে ৯%–১১%', 'opt.c1s2': '১ বছর ভেস্টিং', 'opt.c1s3': '৩ বছর মেয়াদ', 'opt.c1Note': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত রিটার্ন', 'opt.perUnit': '/ ইউনিট',
  'opt.c2Tag': 'প্রকৃত সম্পত্তি', 'opt.c2': 'প্রপার্টি শেয়ার', 'opt.c2Loc': 'পূর্বাচলে বাস্তব সম্পত্তি, সম্পন্নের পর হালাল মুনাফা', 'opt.c2s1': '৫০ বর্গফুট', 'opt.c2s2': '≈ ০.০২০ ডেসিমাল', 'opt.c2s3': 'সম্পন্নের পর ৯%–১১%', 'opt.c2Note': 'কিস্তিতে, অথবা একবারে ৳৪,৪৫,৫০০ (১০% ছাড়)',
  'opt.c3Tag': '৳২–৫ কোটি', 'opt.c3': 'বড় বিনিয়োগকারী', 'opt.c3Loc': 'বুকিংয়ে জমি, সাথে ডিরেক্টর অব সেলস ভূমিকা', 'opt.c3s1': 'অফিস স্পেস', 'opt.c3s2': 'মাসিক পারিশ্রমিক', 'opt.c3s3': 'বিক্রয় কমিশন', 'opt.c3Note': '৳৫ কোটির বেশি', 'opt.c3Price': 'সেলস টিমের সাথে কথা বলুন',
  'inv.tag': '৳১০,০০০ থেকে শুরু', 'inv.title': 'অল্প টাকায়, বাস্তব রিটার্ন।', 'inv.lede': '৳১০,০০০-এর ইউনিটে কোম্পানিতে বিনিয়োগ করুন এবং প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে ৯%–১১% আয় করুন। যত বেশি ইউনিট, তত বেশি হার।', 'inv.units': 'ইউনিট', 'inv.amount': 'আপনার বিনিয়োগ', 'inv.rate': 'বার্ষিক রিটার্ন', 'inv.fp': '১১% পর্যন্ত', 'inv.fpB': 'প্রকল্প সম্পন্ন হওয়া পর্যন্ত, বছরে',
  'pro.tag': 'প্রকল্পের বিবরণ', 'pro.title': 'লেকের পাশে পাঁচ তারকা ঠিকানা।', 'pro.lede': 'পূর্বাচল ডিপ্লোম্যাটিক জোন ও সেক্টর ২৭-এর কাছে লেকমুখী জোড়া টাওয়ার হোটেল ও শপিং কমপ্লেক্স।', 'pro.f1b': 'হোটেল টাওয়ার ও তলা', 'pro.f2b': 'প্রতি টাওয়ারে কক্ষ, প্রতি তলায় ২০টি', 'pro.f3b': 'বেস বিল্ডিং তলা ও বিজনেস তলা', 'pro.f4b': 'কার পার্কিং স্পেস, দুই ধাপের সুবিধা', 'pro.f5b': 'বর্গফুট বেস ফুটপ্রিন্ট, ২৫০ × ৪২০ ফুট', 'pro.f6b': 'হেলিপ্যাড, প্রতি টাওয়ারে একটি, অনুমোদন সাপেক্ষে',
  'pro.m1': 'টাওয়ার', 'pro.m1b': '১–১৬ তলা', 'pro.c1': 'অতিথি কক্ষ, ২০ × ২০ ফুট', 'pro.c1b': 'কিং বা টুইন, লেকের দৃশ্য ও ৯.৫ ফুট তলার উচ্চতা।', 'pro.m2': 'বেস বিল্ডিং', 'pro.m2b': 'সর্বোচ্চ তলা', 'pro.c2': 'ইনফিনিটি পুল ও জিম', 'pro.c2b': 'লেকমুখী পুল ডেক, লাউঞ্জ, চেঞ্জিং রুম ও ফিটনেস ক্লাব।', 'pro.m3': 'শেয়ার্ড প্রথম তলা', 'pro.m3b': 'দুই টাওয়ার', 'pro.c3': 'ডাইনিং ও কনফারেন্স', 'pro.c3b': 'দুটি ডাইনিং হল, কফি শপ, ২০–৫০ জনের কনফারেন্স রুম ও নামাজের ঘর।',
  'in.tag': 'ভবন ঘুরে দেখুন', 'in.title': 'আপনার জীবনের সাথে মানানসই অংশটি খুঁজুন।', 'in.lede': 'হোটেল টাওয়ার, শপিং পোডিয়াম ও বিজনেস সেন্টার, সব এক লেকপাড়ের ঠিকানায়।', 'in.1': 'হোটেল টাওয়ার', 'in.1b': 'দুটি ১৬ তলা পাঁচ তারকা টাওয়ার', 'in.2': 'শপিং পোডিয়াম', 'in.2b': 'দোকান, ব্যাংক, চিকিৎসা, ফার্মেসি, কিডস জোন', 'in.3': 'বিজনেস সেন্টার', 'in.3b': 'দুই তলা অফিস ও মিটিং স্যুট',
  'path.tag': 'দুটি আলাদা পথ', 'path.title': 'দুটি অপশন। প্রতিটিতে ঠিক কী পাবেন, পরিষ্কারভাবে জানুন।', 'path.aEb': 'কোম্পানিতে বিনিয়োগ', 'path.a': 'আপনি পাবলিক লিমিটেড কোম্পানিতে বিনিয়োগ করছেন।', 'path.a1': '৳১০,০০০ থেকে, ৳১০,০০০-এর ইউনিটে', 'path.a2': 'বিনিয়োগের পরিমাণ অনুযায়ী বছরে ৯%, ১০% বা ১১%', 'path.a3': 'প্রকল্প সম্পন্ন হলে রিটার্ন বন্ধ', 'path.a4': 'প্রকল্পের সম্পত্তিতে মালিকানা নেই', 'path.bEb': 'সম্পত্তির মালিকানা', 'path.b': 'আপনি ঢাকায় প্রকৃত সম্পত্তির মালিক হচ্ছেন।', 'path.b1': 'প্রতি শেয়ার ৳৪,৯৫,০০০', 'path.b2': 'প্রতি শেয়ারে সম্পত্তির ৫০ বর্গফুট, প্রায় ০.০২০ ডেসিমাল', 'path.b3': 'ম্যানেজমেন্ট নির্ধারিত ৯%–১১% বার্ষিক হালাল মুনাফা বণ্টন', 'path.b4': 'প্রকল্প সম্পন্ন হয়ে কার্যক্রম চালুর পর মুনাফা শুরু',
  'own.tag': 'সম্পত্তির বিবরণ', 'own.title': 'ঢাকায় বাস্তব সম্পত্তির মালিক হোন।', 'own.lede': 'কিস্তিতে দিন, অথবা একবারে দিয়ে ১০% সাশ্রয় করুন।', 'own.shares': 'প্রপার্টি শেয়ার', 'own.sqft': 'সম্পত্তি', 'unit.sqft': 'বর্গফুট', 'own.decimal': 'আনুমানিক ডেসিমাল', 'own.reg': 'নিয়মিত মূল্য', 'own.up': 'একবারে পরিশোধে (১০% ছাড়)', 'own.inst': 'নিয়মিত মূল্যে কিস্তিতে পরিশোধের সুবিধা আছে।', 'own.cta': 'প্রপার্টি শেয়ার সংরক্ষণ করুন', 'own.park': 'কার পার্কিং স্পেস, দুই ধাপের সুবিধা',
  'lg.tag': '৳২ কোটি থেকে ৳৫ কোটি', 'lg.title': 'বড় বিনিয়োগকারীদের জন্য।', 'lg.lede': 'বুকিংয়ের সময় বরাদ্দ জমির পাশাপাশি ডিরেক্টর অব সেলস হিসেবে যোগ দিন।', 'lg.1': 'ডিরেক্টর অব সেলস হিসেবে যুক্ত হবেন', 'lg.2': 'টেবিল ও চেয়ারসহ এক্সক্লুসিভ প্রিমিয়াম অফিস স্পেস', 'lg.3': 'প্রকল্পের শেয়ার বিক্রয়ের দায়িত্ব', 'lg.4': 'এই দায়িত্বের জন্য মাসিক পারিশ্রমিক', 'lg.5': 'বিক্রি করা শেয়ারে বিক্রয় কমিশন', 'lg.6': 'বিক্রয়ের জন্য ৫০–১০০ শেয়ার, চাইলে আরও', 'lg.7': 'প্রকল্প সম্পন্নের পর ৯%–১১% বার্ষিক হালাল ইনসেনটিভ', 'lg.8': 'এই ওয়েবসাইটে তালিকাভুক্তি', 'lg.cta': '৳৫ কোটির বেশি হলে সেলস টিমের সাথে কথা বলুন',
  'club.tag': 'শেয়ারহোল্ডারদের জন্য', 'club.title': 'লেকসাইড ক্লাব।', 'club.lede': 'আপনার শেয়ারই খুলে দেয় দরজা, আর চা ও কফি আমাদের পক্ষ থেকে।',
  'st.tag': 'লাইভ অবস্থা', 'st.title': 'ভবনটি আজ কোথায়।', 'st.overall': 'সামগ্রিক অগ্রগতি', 'st.sample': 'নমুনা অবস্থা। মাসিক প্রকৌশলী প্রতিবেদন শুরু হলে প্রকৃত তথ্য আসবে। নির্মাণের ছবিগুলো পরিকল্পিত ধারা, সম্পন্ন কাজ নয়।', 'st.updated': 'হালনাগাদ', 'st.c1': 'পাইলিং ও বেসমেন্ট', 'st.c2': 'পোডিয়াম ও টাওয়ার কোর', 'st.c3': 'টপড আউট, ফাসাদ বসছে',
  s1: 'অনুমোদন, সাইট প্রস্তুতি, মাটি পরীক্ষা', s2: 'পাইলিং ও পাইল ক্যাপ', s3: 'খনন, রিটেইনিং ওয়াল, পানি নিষ্কাশন', s4: 'বেসমেন্ট কাঠামো B2, B1', s5: 'পোডিয়াম কাঠামো ও ট্রান্সফার স্ল্যাব', s6: 'টাওয়ার A ও B কাঠামো', s7: 'ভবন সার্ভিস, লিফট', s8: 'ফাসাদ ও আবরণ', s9: 'অভ্যন্তরীণ ফিনিশ ও ফিট-আউট', s10: 'বাহ্যিক কাজ, পরীক্ষা, হস্তান্তর',
  'fomo.tag': 'কেন আগে বিনিয়োগ করবেন', 'fomo.title': 'আজকের দাম: প্রতি শেয়ার ৳৪,৯৫,০০০।', 'fomo.lede': 'শেয়ারের দাম দিন দিন বাড়ছে। আজকের দামে কিনতে আগেই বিনিয়োগ করুন, একবারে পরিশোধে ১০% সাশ্রয় করুন।', 'fomo.today': 'আজ প্রতি শেয়ারের মূল্য', 'fomo.price': '৳৪,৯৫,০০০', 'fomo.up': 'একবারে পরিশোধে ৳৪,৪৫,৫০০',
  'pap.tag': 'পরিষ্কার কাগজপত্র', 'pap.title': 'প্রতিটি ধাপে স্পষ্ট কাগজপত্র।', 'pap.lede': 'সম্পত্তি ক্রেতারা বাংলাদেশের ক্রয় ধাপগুলো অনুসরণ করেন, যা আপনার ড্যাশবোর্ডে একে একে দেখা যায়।', 'pap.1': 'বুকিং ও বরাদ্দ', 'pap.2': 'দলিল যাচাই ও রাজউক অনুমোদন', 'pap.3': 'নিবন্ধিত বায়নানামা', 'pap.4': 'সাফ-কবলা ও নিবন্ধন', 'pap.5': 'নামজারি ও হস্তান্তর',
  'mg.tag': 'ম্যানেজমেন্ট', 'mg.title': 'আপনার বিনিয়োগ কারা দেখাশোনা করেন।', 'mg.t1': 'নির্মাণ', 'mg.t2': 'পরিচালনা', 'mg.t3': 'প্রতিবেদন', 'mg.h1': 'এক দল গড়ে তোলে।', 'mg.p1': 'স্থপতি, কাঠামো প্রকৌশলী ও হোটেল অপারেটরকে নিয়ে এক নকশায় লেকসাইড প্যাভিলিয়ন ম্যানেজমেন্ট সম্পত্তিটি নির্মাণ করে। ক্লায়েন্ট নিশ্চিত করলে নামগুলো প্রকাশিত হবে।', 'mg.h2': 'একই দল পরিচালনা করে।', 'mg.p2': 'ম্যানেজমেন্ট সম্পত্তি পরিচালনা ও রক্ষণাবেক্ষণ করে এবং সব কাগজপত্র প্রস্তুত করে, তাই আপনার যোগাযোগ এক দলের সাথেই।', 'mg.h3': 'প্রতিবেদন আপনি দেখেন।', 'mg.p3': 'প্রতি মাসে একজন স্বাধীন প্রকৌশলীর প্রতিবেদন প্রতিটি বিনিয়োগকারীর কাছে প্রকাশিত হয়, আর এই পাতার অগ্রগতির সংখ্যা সেখান থেকেই আসে।',
  'rev.tag': 'গ্রাহকদের মতামত', 'rev.title': 'প্রথম দিকের বিনিয়োগকারীদের প্রিয়।', 'rev.proof': 'ডেমো রিভিউ', 'rev.note': 'উদাহরণস্বরূপ ব্যক্তি ও উক্তি, প্রকৃত বিনিয়োগকারী নন',
  'lead.tag': 'যোগাযোগ করুন', 'lead.title': 'আপনার বিনিয়োগ নিয়ে আমাদের টিমের সঙ্গে কথা বলুন।', 'lead.lede': 'আপনার নাম ও নম্বর দিন, আমাদের দল যোগাযোগ করবে।', 'lead.name': 'পুরো নাম', 'lead.phone': 'ফোন নম্বর', 'lead.interest': 'আমি আগ্রহী', 'lead.i1': '৳১০,০০০ বিনিয়োগে', 'lead.i2': 'প্রপার্টি শেয়ারে', 'lead.i3': 'বড় বিনিয়োগে, ৳২ কোটি বা তার বেশি', 'lead.cta': 'কল পেতে অনুরোধ করুন', 'lead.err': 'অনুগ্রহ করে নাম ও ফোন নম্বর দিন।', 'lead.ok': 'ধন্যবাদ। আমাদের দল আপনার সাথে যোগাযোগ করবে।',
  'foot.old': 'বর্তমান ডিজাইন', 'foot.note': 'লেকসাইড প্যাভিলিয়ন একটি উন্নয়নাধীন ধারণা। সব ছবি শিল্পীর কল্পনা এবং নির্মিত ভবন ভিন্ন হতে পারে। দেখানো হারগুলো প্রতিটি অপশনের শর্ত, নিশ্চয়তা নয়। অফারগুলো বাংলাদেশের প্রযোজ্য বিধি ও আইনি অনুমোদন সাপেক্ষে।',
  'chat.title': 'লেকসাইড টিম',
  'tr.1': 'হালাল আয়', 'tr.2': 'বছরে ১১% পর্যন্ত', 'tr.3': 'ঢাকায় প্রকৃত সম্পত্তি', 'tr.4': 'কিস্তির সুবিধা', 'tr.5': 'পরিষ্কার কাগজপত্র', 'tr.6': 'মাসিক প্রকৌশলী প্রতিবেদন',
  'why.tag': 'কেন লেকসাইড প্যাভিলিয়ন', 'why.title': 'রাজধানীতে একটি বাস্তব সম্পদ, যার আয় আপনি বুঝিয়ে বলতে পারেন।', 'why.lede': 'ঢাকায় জমি দুর্লভ, আর পূর্বাচলেই শহর বাড়ছে। এটি তার একটি অংশ ধরে রাখার আপনার উপায়।', 'why.1': 'ঢাকায় প্রকৃত সম্পত্তির মালিক হোন', 'why.1b': 'প্রতিটি প্রপার্টি শেয়ারে রাজধানীর লেকপাড়ের পাঁচ তারকা কমপ্লেক্সের ৫০ বর্গফুট, আপনার নামে।', 'why.2': 'বছরে ১১% পর্যন্ত আয়', 'why.2b': 'কোম্পানির বিনিয়োগকারীরা প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে ৯%–১১% পান। প্রপার্টি শেয়ারহোল্ডাররা হোটেল চালু হলে বছরে ৯%–১১% পান।', 'why.3': 'হালাল আয়', 'why.3b': 'মুনাফা আসে একটি চালু হোটেল ও শপিং কমপ্লেক্স থেকে, যা হালাল আয় হিসেবে আপনার সাথে ভাগ করা হয়।', 'why.4': 'ছোট করে শুরু, বা ১০% সাশ্রয়', 'why.4b': '৳১০,০০০ দিয়ে শুরু করুন, প্রপার্টি শেয়ার কিস্তিতে নিন, অথবা একবারে পরিশোধ করে ৳৪৯,৫০০ সাশ্রয় করুন।',
  'how.tag': 'কীভাবে কাজ করে', 'how.title': 'সাইন-আপ থেকে প্রথম রিটার্ন, তিন ধাপে।', 'how.cta': 'অ্যাকাউন্ট খুলুন', 'how.1': 'নিবন্ধন ও যাচাই', 'how.1b': 'মোবাইল নম্বর দিয়ে সাইন আপ করুন, এনআইডি বা পাসপোর্টে কেওয়াইসি সম্পন্ন করুন, নমিনি যোগ করুন।', 'how.2': 'ইউনিট বা শেয়ার বেছে নিন', 'how.2b': 'কোম্পানিতে ৳১০,০০০-এর ইউনিট, অথবা ৳৪,৯৫,০০০-এর প্রপার্টি শেয়ার নিন, বিকাশ, নগদ, কার্ড বা ব্যাংকে পরিশোধ করুন।', 'how.3': 'ড্যাশবোর্ডে অনুসরণ করুন', 'how.3b': 'একই ইনভেস্টর ড্যাশবোর্ডে নির্মাণ, কাগজপত্র ও আপনার রিটার্ন দেখুন, মাসিক প্রকৌশলী প্রতিবেদনসহ।',
  'faq.tag': 'প্রশ্ন', 'faq.title': 'প্রায়ই জিজ্ঞাসা। সহজ উত্তর।', 'faq.lede': 'আরও কিছু জানতে চ্যাটে জিজ্ঞেস করুন বা নিচে নম্বর দিন।', 'faq.q1': 'সর্বনিম্ন কত বিনিয়োগ করা যায়?', 'faq.a1': '৳১০,০০০, কোম্পানি বিনিয়োগের এক ইউনিট। যখন খুশি ৳১০,০০০-এর ইউনিট যোগ করতে পারেন, ৳৪,৯০,০০০ পর্যন্ত।', 'faq.q2': 'রিটার্ন কি নিশ্চিত?', 'faq.a2': 'না। দেখানো হারগুলো প্রতিটি অপশনের শর্ত, নিশ্চয়তা নয়। প্রপার্টি শেয়ারের মুনাফা ৯%–১১% সীমার মধ্যে ম্যানেজমেন্ট নির্ধারণ করে এবং তা শুরু হয় প্রকল্প সম্পন্ন হয়ে চালু হওয়ার পর।', 'faq.q3': 'দুটি অপশনের পার্থক্য কী?', 'faq.a3': '৳১০,০০০ অপশন কোম্পানিতে বিনিয়োগ: প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে ৯%–১১%, সম্পত্তির মালিকানা নেই, সম্পন্নের পর রিটার্ন নেই। প্রপার্টি শেয়ার হলো সম্পত্তির ৫০ বর্গফুটের মালিকানা, হোটেল চালু হলে বছরে ৯%–১১% মুনাফাসহ।', 'faq.q4': 'প্রপার্টি শেয়ার কি কিস্তিতে নেওয়া যায়?', 'faq.a4': 'হ্যাঁ। ৳৪,৯৫,০০০ নিয়মিত মূল্যে কিস্তির সুবিধা আছে। পুরো টাকা একবারে দিলে ১০% ছাড়ে শেয়ারের মূল্য ৳৪,৪৫,৫০০।', 'faq.q5': 'আমি বিদেশে থাকি। বিনিয়োগ করতে পারব?', 'faq.a5': 'হ্যাঁ। প্রবাসী বাংলাদেশিরা পাসপোর্টে কেওয়াইসি সম্পন্ন করে ব্যাংকিং চ্যানেলে বিনিয়োগ করেন।', 'faq.q6': 'নির্মাণ কীভাবে অনুসরণ করব?', 'faq.a6': 'এই পাতার ও আপনার ড্যাশবোর্ডের লাইভ অবস্থা আসে মাসিক স্বাধীন প্রকৌশলী প্রতিবেদন থেকে।',
  'chat.sub': 'সাধারণত কয়েক মিনিটে উত্তর দেয়', 'chat.btn': 'আমাদের সাথে চ্যাট করুন', 'chat.ph': 'একটি বার্তা লিখুন', 'dt.tag': 'কোম্পানিতে বিনিয়োগ',
  'dt.title': '৳১০,০০০ অপশন', 'dt.a': 'বিনিয়োগের পরিমাণ', 'dt.b': 'বার্ষিক রিটার্ন', 'dt.r1': '৳১০,০০০–৳১,০০,০০০', 'dt.v1': 'বছরে ৯%', 'dt.r2': '৳১,১০,০০০–৳২,৩০,০০০', 'dt.v2': 'বছরে ১০%', 'dt.r3': '৳২,৪০,০০০–৳৪,৯০,০০০', 'dt.v3': 'বছরে ১১%', 'dt.1': 'ন্যূনতম ভেস্টিং সময়কাল: ১ বছর', 'dt.2': 'মেয়াদপূর্তি: ৩ বছর', 'dt.3': 'রিটার্ন শুধু প্রকল্প সম্পন্ন হওয়া পর্যন্ত', 'dt.4': 'এই অপশন প্রকল্পের সম্পত্তিতে মালিকানা দেয় না, তাই সম্পন্ন হওয়ার পর আর কোনো রিটার্ন নেই',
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
    ['সর্বনিম্ন কত?', '৳১০,০০০, যা কোম্পানি বিনিয়োগের এক ইউনিট।'],
    ['কত রিটার্ন পাব?', 'বিনিয়োগের পরিমাণ অনুযায়ী বছরে ৯%, ১০% বা ১১%, প্রকল্প সম্পন্ন হওয়া পর্যন্ত।'],
    ['সম্পত্তির মালিক হব কীভাবে?', '৳৪,৯৫,০০০ মূল্যে প্রপার্টি শেয়ার কিনুন। প্রতিটিতে সম্পত্তির ৫০ বর্গফুট, প্রায় ০.০২০ ডেসিমাল।'],
    ['কিস্তিতে দেওয়া যাবে?', 'হ্যাঁ, কিস্তির সুবিধা আছে। একবারে পরিশোধে ১০% সাশ্রয়, শেয়ারপ্রতি ৳৪,৪৫,৫০০।'],
  ],
};
// Demo reviews: example people and quotes, labelled as demo on the page.
const REVIEWS = [
  { avatar: '/img/avatar-01-256.webp', photo: '/img/promenade-walk-1280.webp', en: { name: 'Rezaul Karim', role: 'Businessman · Dhaka', head: '"A landmark in one address"', text: 'I have watched Purbachal grow for years. A five-star hotel and a shopping destination by the lake, in one address.' }, bn: { name: 'রেজাউল করিম', role: 'ব্যবসায়ী · ঢাকা', head: '"এক ঠিকানায় এক ল্যান্ডমার্ক"', text: 'বছরের পর বছর পূর্বাচলকে বেড়ে উঠতে দেখেছি। লেকের পাশে পাঁচ তারকা হোটেল আর শপিং ডেস্টিনেশন, এক ঠিকানায়।' } },
  { avatar: '/img/avatar-02-256.webp', photo: '/img/hands-phone-lake-1280.webp', en: { name: 'Farzana Akter', role: 'Doctor · Chattogram', head: '"Clear from the first screen"', text: 'I started with the ৳10,000 option. What gave me confidence was how clearly the plan is laid out, floor by floor.' }, bn: { name: 'ফারজানা আক্তার', role: 'চিকিৎসক · চট্টগ্রাম', head: '"প্রথম স্ক্রিন থেকেই পরিষ্কার"', text: '৳১০,০০০ অপশন দিয়ে শুরু করেছি। আস্থা পেয়েছি পরিকল্পনাটা তলা ধরে ধরে কত স্পষ্ট, তা দেখে।' } },
  { avatar: '/img/avatar-03-256.webp', photo: '/img/paperwork-desk-1280.webp', en: { name: 'Shirin Sultana', role: 'Retired banker · Rajshahi', head: '"Structure before pictures"', text: 'After thirty years in banking I read the structure before the pictures. The structure here is clear.' }, bn: { name: 'শিরিন সুলতানা', role: 'অবসরপ্রাপ্ত ব্যাংকার · রাজশাহী', head: '"ছবির আগে কাঠামো"', text: 'ত্রিশ বছর ব্যাংকে কাটিয়ে আমি ছবির আগে কাঠামো পড়ি। এখানে কাঠামোটা পরিষ্কার।' } },
];

let lang = 'en';
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = (n, opts) => n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', opts);
const taka = n => '৳' + num(n);
const say = key => (lang === 'bn' ? bn[key] : en[key]) || key;

function setLang(next) {
  lang = next === 'bn' ? 'bn' : 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.textContent;
    el.textContent = lang === 'bn' && bn[el.dataset.t] ? bn[el.dataset.t] : el.dataset.en;
  });
  $('lang').textContent = lang === 'bn' ? 'English' : 'বাংলা';
  try { localStorage.setItem('lp:lang', lang); } catch {}
  renderAll();
}

// Hero video: pause control, and stop playback while the hero is off screen
const video = $('hero-video');
let userPaused = false;
const setSound = () => { $('sound').textContent = video.paused ? say('hero.play') : say('hero.pause'); $('sound').setAttribute('aria-pressed', String(video.paused)); };
$('sound').addEventListener('click', () => { userPaused = !video.paused; if (video.paused) video.play().catch(() => {}); else video.pause(); setSound(); });
new IntersectionObserver(([e]) => { if (userPaused || reduced) return; if (e.isIntersecting) video.play().catch(() => {}); else video.pause(); }, { threshold: .1 }).observe(video);
if (reduced) video.pause();
video.addEventListener('play', setSound); video.addEventListener('pause', setSound);

// Hero path tabs
const heroTabs = [...document.querySelectorAll('#hero-bar [role="tab"]')];
heroTabs.forEach(t => t.addEventListener('click', () => heroTabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); $(o.getAttribute('aria-controls')).hidden = !on; })));

// ৳10,000 units
let units = 1;
const rateFor = amount => amount <= 100000 ? 9 : amount <= 230000 ? 10 : 11;
function renderUnits() {
  const a = units * 10000, r = rateFor(a);
  $('u-n').textContent = num(units);
  $('u-amount').textContent = taka(a);
  $('u-rate').textContent = num(r) + '%';
  document.querySelectorAll('.tiers span').forEach(s => s.classList.toggle('is-on', Number(s.dataset.tier) === r));
  document.querySelector('#units [data-step="-1"]').disabled = units <= 1;
  document.querySelector('#units [data-step="1"]').disabled = units >= 49;
}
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
  $('st-updated').textContent = say('st.updated') + ': ' + new Date(status.updated).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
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

// Reviews carousel
let review = 0;
function renderReview(fade) {
  const r = REVIEWS[review], t = r[lang];
  const swap = () => { $('rv-img').src = r.avatar; $('rv-photo').src = r.photo; $('rv-name').textContent = t.name; $('rv-role').textContent = t.role; $('rv-head').textContent = t.head; $('rv-text').textContent = t.text; $('rv-photo').classList.remove('is-fading'); };
  if (fade && !reduced) { $('rv-photo').classList.add('is-fading'); setTimeout(swap, 300); } else swap();
}
$('rv-prev').addEventListener('click', () => { review = (review + REVIEWS.length - 1) % REVIEWS.length; renderReview(true); });
$('rv-next').addEventListener('click', () => { review = (review + 1) % REVIEWS.length; renderReview(true); });

// Text chat, demo only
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
$('wa').href = 'https://wa.me/' + WHATSAPP;

function renderAll() { renderUnits(); renderShares(); renderStatus(); renderReview(false); renderChat(); setSound(); }

// Lead form: stored with the same key as the main site until a backend exists
$('lead').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value.trim();
  f.name.toggleAttribute('aria-invalid', !name); f.phone.toggleAttribute('aria-invalid', !phone);
  $('lead-err').hidden = !!(name && phone);
  if (!name || !phone) return;
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push({ id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'v2', lang, name, phone, interest: f.interest.value }); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  f.querySelectorAll('input, select, button').forEach(el => { el.disabled = true; });
  $('lead-ok').hidden = false;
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
$('menu').addEventListener('click', () => { const open = $('nav-links').classList.toggle('is-open'); $('menu').setAttribute('aria-expanded', open); });
$('nav-links').addEventListener('click', e => { if (e.target.closest('a')) { $('nav-links').classList.remove('is-open'); $('menu').setAttribute('aria-expanded', 'false'); } });
addEventListener('scroll', () => $('nav').classList.toggle('is-scrolled', scrollY > 40), { passive: true });
const links = [...document.querySelectorAll('#nav-links a')];
const seen = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) links.forEach(l => l.classList.toggle('is-on', l.hash === '#' + en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
links.forEach(l => { const t = document.querySelector(l.hash); if (t) seen.observe(t); });
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
tabs.forEach(t => t.addEventListener('click', () => tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); $(o.getAttribute('aria-controls')).hidden = !on; })));
$('details-open').addEventListener('click', () => $('details').showModal());

let saved = null;
try { saved = localStorage.getItem('lp:lang'); } catch {}
setLang(new URLSearchParams(location.search).get('lang') || saved || 'en');
