// New design for Lakeside Pavilion. Plain script, no scroll animation library.
// English lives in the markup; Bangla lives here. Elements carry data-t="key".
const WHATSAPP = '8800000000000';   // placeholder, same as the footer number on the main site

const bn = {
  'nav.invest': 'বিনিয়োগ', 'nav.project': 'প্রকল্প', 'nav.own': 'মালিকানা', 'nav.progress': 'অগ্রগতি', 'nav.management': 'ম্যানেজমেন্ট', 'nav.contact': 'যোগাযোগ', 'nav.signin': 'সাইন ইন',
  'cta.invest': 'এখনই বিনিয়োগ করুন', 'cta.3d': '৩ডি মডেল দেখুন', 'cta.details': 'বিস্তারিত দেখুন',
  'hero.tag': 'পূর্বাচল, ঢাকা', 'hero.title': 'ঢাকার লেকপাড়ের ল্যান্ডমার্কের অংশীদার হোন।', 'hero.lede': '৳১০,০০০ থেকে বিনিয়োগ করে বছরে ১১% পর্যন্ত আয় করুন, অথবা রাজধানী ঢাকায় প্রকৃত সম্পত্তির মালিক হোন।', 'hero.cardEb': 'এখান থেকে শুরু', 'hero.card': 'সর্বনিম্ন বিনিয়োগ',
  'hero.b1': 'কোম্পানিতে বিনিয়োগ', 'hero.b1b': '৳১০,০০০ থেকে, প্রকল্প সম্পন্ন হওয়া পর্যন্ত বছরে ১১% পর্যন্ত', 'hero.b2': 'সম্পত্তির মালিক হোন', 'hero.b2b': 'প্রতি শেয়ার ৳৪,৯৫,০০০, ৫০ বর্গফুট প্রকৃত সম্পত্তি', 'hero.b3': '৩ডিতে ঘুরে দেখুন', 'hero.b3b': 'সিদ্ধান্তের আগে টাওয়ার ঘুরে দেখুন',
  'inv.tag': 'সর্বনিম্ন বিনিয়োগ', 'inv.title': '৳১০,০০০ দিয়ে শুরু করুন।', 'inv.lede': '৳১০,০০০-এর ইউনিটে কোম্পানিতে বিনিয়োগ করুন এবং প্রকল্প সম্পন্ন হওয়া পর্যন্ত বার্ষিক রিটার্ন পান। যখন প্রস্তুত, আরও ইউনিট যোগ করুন।', 'inv.units': 'ইউনিট', 'inv.amount': 'আপনার বিনিয়োগ', 'inv.rate': 'বার্ষিক রিটার্ন',
  'pro.tag': 'প্রকল্পের বিবরণ', 'pro.title': 'লেকের পাশে পাঁচ তারকা ঠিকানা।', 'pro.lede': 'পূর্বাচল ডিপ্লোম্যাটিক জোন ও সেক্টর ২৭-এর কাছে লেকমুখী জোড়া টাওয়ার হোটেল ও শপিং কমপ্লেক্স।', 'pro.f1': '২ × ১৬', 'pro.f1b': 'হোটেল টাওয়ার ও তলা', 'pro.f2': '৩২০', 'pro.f2b': 'প্রতি টাওয়ারে কক্ষ, প্রতি তলায় ২০টি', 'pro.f3': '৭ + ২', 'pro.f3b': 'বেস বিল্ডিং তলা ও বিজনেস তলা', 'pro.f4': '৮৪০', 'pro.f4b': 'কার পার্কিং স্পেস, দুই ধাপের সুবিধা', 'pro.f5': '১,০৫,০০০', 'pro.f5b': 'বর্গফুট বেস ফুটপ্রিন্ট, ২৫০ × ৪২০ ফুট', 'pro.f6': '২', 'pro.f6b': 'হেলিপ্যাড, প্রতি টাওয়ারে একটি, অনুমোদন সাপেক্ষে',
  'pro.c1': 'অতিথি কক্ষ', 'pro.c1b': '২০ × ২০ ফুট, কিং বা টুইন, লেকের দৃশ্যসহ।', 'pro.c2': 'পুল ও জিম', 'pro.c2b': 'বেস বিল্ডিংয়ের সর্বোচ্চ তলায়।', 'pro.c3': 'খাবারের ব্যবস্থা', 'pro.c3b': 'শেয়ার্ড প্রথম তলায় দুটি ডাইনিং হল ও কফি শপ।',
  'path.tag': 'দুটি আলাদা পথ', 'path.title': 'কোম্পানিতে বিনিয়োগ করুন, অথবা সম্পত্তির মালিক হোন।', 'path.aEb': 'কোম্পানিতে বিনিয়োগ', 'path.a': 'আপনি পাবলিক লিমিটেড কোম্পানিতে বিনিয়োগ করছেন।', 'path.a1': '৳১০,০০০ থেকে, ৳১০,০০০-এর ইউনিটে', 'path.a2': 'বিনিয়োগের পরিমাণ অনুযায়ী বছরে ৯%, ১০% বা ১১%', 'path.a3': 'প্রকল্প সম্পন্ন হলে রিটার্ন বন্ধ', 'path.a4': 'প্রকল্পের সম্পত্তিতে মালিকানা নেই', 'path.bEb': 'সম্পত্তির মালিকানা', 'path.b': 'আপনি ঢাকায় প্রকৃত সম্পত্তির মালিক হচ্ছেন।', 'path.b1': 'প্রতি শেয়ার ৳৪,৯৫,০০০', 'path.b2': 'প্রতি শেয়ারে সম্পত্তির ৫০ বর্গফুট, প্রায় ০.০২০ ডেসিমাল', 'path.b3': 'ম্যানেজমেন্ট নির্ধারিত ৯%–১১% বার্ষিক হালাল মুনাফা বণ্টন', 'path.b4': 'প্রকল্প সম্পন্ন হয়ে কার্যক্রম চালুর পর মুনাফা শুরু',
  'own.tag': 'সম্পত্তির বিবরণ', 'own.title': 'আপনার প্রপার্টি শেয়ার হিসাব করুন।', 'own.lede': 'কিস্তিতে দিন, অথবা একবারে দিয়ে ১০% সাশ্রয় করুন।', 'own.shares': 'প্রপার্টি শেয়ার', 'own.sqft': 'সম্পত্তি', 'unit.sqft': 'বর্গফুট', 'own.decimal': 'আনুমানিক ডেসিমাল', 'own.reg': 'নিয়মিত মূল্য', 'own.up': 'একবারে পরিশোধে (১০% ছাড়)', 'own.inst': 'নিয়মিত মূল্যে কিস্তিতে পরিশোধের সুবিধা আছে।', 'own.cta': 'প্রপার্টি শেয়ার সংরক্ষণ করুন',
  'lg.tag': '৳২ কোটি থেকে ৳৫ কোটি', 'lg.title': 'বড় বিনিয়োগকারীদের জন্য।', 'lg.lede': 'বুকিংয়ের সময় বরাদ্দ জমির পাশাপাশি ডিরেক্টর অব সেলস হিসেবে যোগ দিন।', 'lg.1': 'ডিরেক্টর অব সেলস হিসেবে যুক্ত হবেন', 'lg.2': 'টেবিল ও চেয়ারসহ এক্সক্লুসিভ প্রিমিয়াম অফিস স্পেস', 'lg.3': 'প্রকল্পের শেয়ার বিক্রয়ের দায়িত্ব', 'lg.4': 'এই দায়িত্বের জন্য মাসিক পারিশ্রমিক', 'lg.5': 'বিক্রি করা শেয়ারে বিক্রয় কমিশন', 'lg.6': 'বিক্রয়ের জন্য ৫০–১০০ শেয়ার, চাইলে আরও', 'lg.7': 'প্রকল্প সম্পন্নের পর ৯%–১১% বার্ষিক হালাল ইনসেনটিভ', 'lg.8': 'এই ওয়েবসাইটে তালিকাভুক্তি', 'lg.cta': '৳৫ কোটির বেশি হলে সেলস টিমের সাথে কথা বলুন',
  'club.tag': 'শেয়ারহোল্ডারদের জন্য', 'club.title': 'লেকসাইড ক্লাব।', 'club.lede': 'আপনার শেয়ারই খুলে দেয় দরজা, আর চা ও কফি আমাদের পক্ষ থেকে।',
  'st.tag': 'লাইভ অবস্থা', 'st.title': 'ভবনটি আজ কোথায়।', 'st.overall': 'সামগ্রিক অগ্রগতি', 'st.sample': 'নমুনা অবস্থা। মাসিক প্রকৌশলী প্রতিবেদন শুরু হলে প্রকৃত তথ্য আসবে।', 'st.updated': 'হালনাগাদ',
  s1: 'অনুমোদন, সাইট প্রস্তুতি, মাটি পরীক্ষা', s2: 'পাইলিং ও পাইল ক্যাপ', s3: 'খনন, রিটেইনিং ওয়াল, পানি নিষ্কাশন', s4: 'বেসমেন্ট কাঠামো B2, B1', s5: 'পোডিয়াম কাঠামো ও ট্রান্সফার স্ল্যাব', s6: 'টাওয়ার A ও B কাঠামো', s7: 'ভবন সার্ভিস, লিফট', s8: 'ফাসাদ ও আবরণ', s9: 'অভ্যন্তরীণ ফিনিশ ও ফিট-আউট', s10: 'বাহ্যিক কাজ, পরীক্ষা, হস্তান্তর',
  'fomo.tag': 'কেন আগে বিনিয়োগ করবেন', 'fomo.title': 'টাওয়ারের সাথে দামও বাড়ে।', 'fomo.lede': 'শেয়ারের দাম দিন দিন বাড়ছে। আজকের দাম ধরে রাখতে আগেই বিনিয়োগ করুন।', 'fomo.today': 'আজ প্রতি শেয়ারের মূল্য', 'fomo.price': '৳৪,৯৫,০০০', 'fomo.up': 'একবারে পরিশোধে ৳৪,৪৫,৫০০',
  'pap.tag': 'পরিষ্কার কাগজপত্র', 'pap.title': 'প্রতিটি ধাপ নথিভুক্ত।', 'pap.lede': 'সম্পত্তি ক্রেতারা বাংলাদেশের ক্রয় ধাপগুলো অনুসরণ করেন, যা আপনার ড্যাশবোর্ডে একে একে দেখা যায়।', 'pap.1': 'বুকিং ও বরাদ্দ', 'pap.2': 'দলিল যাচাই ও রাজউক অনুমোদন', 'pap.3': 'নিবন্ধিত বায়নানামা', 'pap.4': 'সাফ-কবলা ও নিবন্ধন', 'pap.5': 'নামজারি ও হস্তান্তর',
  'mg.tag': 'ম্যানেজমেন্ট', 'mg.title': 'আপনার বিনিয়োগ কারা দেখাশোনা করেন।', 'mg.t1': 'নির্মাণ', 'mg.t2': 'পরিচালনা', 'mg.t3': 'প্রতিবেদন', 'mg.h1': 'এক দল গড়ে তোলে।', 'mg.p1': 'স্থপতি, কাঠামো প্রকৌশলী ও হোটেল অপারেটরকে নিয়ে এক নকশায় লেকসাইড প্যাভিলিয়ন ম্যানেজমেন্ট সম্পত্তিটি নির্মাণ করে। ক্লায়েন্ট নিশ্চিত করলে নামগুলো প্রকাশিত হবে।', 'mg.h2': 'একই দল পরিচালনা করে।', 'mg.p2': 'ম্যানেজমেন্ট সম্পত্তি পরিচালনা ও রক্ষণাবেক্ষণ করে এবং সব কাগজপত্র প্রস্তুত করে, তাই আপনার যোগাযোগ এক দলের সাথেই।', 'mg.h3': 'প্রতিবেদন আপনি দেখেন।', 'mg.p3': 'প্রতি মাসে একজন স্বাধীন প্রকৌশলীর প্রতিবেদন প্রতিটি বিনিয়োগকারীর কাছে প্রকাশিত হয়, আর এই পাতার অগ্রগতির সংখ্যা সেখান থেকেই আসে।',
  'rev.tag': 'গ্রাহকদের মতামত · ডেমো', 'rev.title': 'বিনিয়োগকারীরা যা বলেন।', 'rev.note': 'ডেমো রিভিউ: উদাহরণস্বরূপ ব্যক্তি ও উক্তি, প্রকৃত বিনিয়োগকারী নন।', 'rev.1': 'বছরের পর বছর পূর্বাচলকে বেড়ে উঠতে দেখেছি। লেকের পাশে পাঁচ তারকা হোটেল আর শপিং ডেস্টিনেশন, এক ঠিকানায়।', 'rev.1n': 'রেজাউল করিম, ঢাকা', 'rev.2': '৳১০,০০০ অপশন দিয়ে শুরু করেছি। আস্থা পেয়েছি পরিকল্পনাটা কত স্পষ্ট, তা দেখে।', 'rev.2n': 'ফারজানা আক্তার, চট্টগ্রাম', 'rev.3': 'ত্রিশ বছর ব্যাংকে কাটিয়ে আমি ছবির আগে কাঠামো পড়ি। এখানে কাঠামোটা পরিষ্কার।', 'rev.3n': 'শিরিন সুলতানা, রাজশাহী',
  'lead.tag': 'যোগাযোগ করুন', 'lead.title': 'আমাদের কল করতে বলুন।', 'lead.lede': 'আপনার নাম ও নম্বর দিন, আমাদের দল যোগাযোগ করবে।', 'lead.name': 'পুরো নাম', 'lead.phone': 'ফোন নম্বর', 'lead.interest': 'আমি আগ্রহী', 'lead.i1': '৳১০,০০০ বিনিয়োগে', 'lead.i2': 'প্রপার্টি শেয়ারে', 'lead.i3': 'বড় বিনিয়োগে, ৳২ কোটি বা তার বেশি', 'lead.cta': 'জমা দিন', 'lead.err': 'অনুগ্রহ করে নাম ও ফোন নম্বর দিন।', 'lead.ok': 'ধন্যবাদ। আমাদের দল আপনার সাথে যোগাযোগ করবে।',
  'foot.old': 'বর্তমান ডিজাইন', 'foot.note': 'লেকসাইড প্যাভিলিয়ন একটি উন্নয়নাধীন ধারণা। সব ছবি শিল্পীর কল্পনা এবং নির্মিত ভবন ভিন্ন হতে পারে। দেখানো হারগুলো প্রতিটি অপশনের শর্ত, নিশ্চয়তা নয়। অফারগুলো বাংলাদেশের প্রযোজ্য বিধি ও আইনি অনুমোদন সাপেক্ষে।',
  'chat.title': 'আমাদের সাথে চ্যাট করুন', 'chat.demo': 'ডেমো',
  'dt.title': '৳১০,০০০ অপশন', 'dt.a': 'বিনিয়োগের পরিমাণ', 'dt.b': 'বার্ষিক রিটার্ন', 'dt.r1': '৳১০,০০০–৳১,০০,০০০', 'dt.v1': 'বছরে ৯%', 'dt.r2': '৳১,১০,০০০–৳২,৩০,০০০', 'dt.v2': 'বছরে ১০%', 'dt.r3': '৳২,৪০,০০০–৳৪,৯০,০০০', 'dt.v3': 'বছরে ১১%', 'dt.1': 'ন্যূনতম ভেস্টিং সময়কাল: ১ বছর', 'dt.2': 'মেয়াদপূর্তি: ৩ বছর', 'dt.3': 'রিটার্ন শুধু প্রকল্প সম্পন্ন হওয়া পর্যন্ত', 'dt.4': 'এই অপশন প্রকল্পের সম্পত্তিতে মালিকানা দেয় না, তাই সম্পন্ন হওয়ার পর আর কোনো রিটার্ন নেই',
};
const en = {
  s1: 'Approvals, site setup, soil test', s2: 'Piling and pile caps', s3: 'Excavation, retaining walls, dewatering', s4: 'Basement structure B2, B1', s5: 'Podium structure and transfer slab', s6: 'Tower A and B structure', s7: 'Building services, lifts', s8: 'Façade and envelope', s9: 'Interior finishes and fit-out', s10: 'External works, testing, handover', 'st.updated': 'Updated',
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

let lang = 'en';
const $ = id => document.getElementById(id);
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

// ৳10,000 units
let units = 1;
const rateFor = amount => amount <= 100000 ? 9 : amount <= 230000 ? 10 : 11;
function renderUnits() {
  const a = units * 10000;
  $('u-n').textContent = num(units);
  $('u-amount').textContent = taka(a);
  $('u-rate').textContent = num(rateFor(a)) + '%';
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
fetch('/v2/status.json', { cache: 'no-store' }).then(r => r.json()).then(d => { status = d; renderStatus(); }).catch(() => { document.getElementById('progress').hidden = true; });

// Text chat, demo only
function renderChat() {
  $('chat-log').innerHTML = '';
  $('chat-q').innerHTML = '';
  addMsg(lang === 'bn' ? 'আসসালামু আলাইকুম। কী জানতে চান?' : 'Hello. What would you like to know?');
  QA[lang].forEach(([q, a]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = q;
    b.addEventListener('click', () => { addMsg(q, true); addMsg(a); });
    $('chat-q').append(b);
  });
}
function addMsg(text, me) {
  const p = document.createElement('p'); p.textContent = text; if (me) p.className = 'me';
  $('chat-log').append(p); $('chat-log').scrollTop = 1e6;
}
$('chat-open').addEventListener('click', () => { $('chat').hidden = !$('chat').hidden; });
$('chat-close').addEventListener('click', () => { $('chat').hidden = true; });
$('wa').href = 'https://wa.me/' + WHATSAPP;

function renderAll() { renderUnits(); renderShares(); renderStatus(); renderChat(); }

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

// Nav, tabs, dialog
$('lang').addEventListener('click', () => setLang(lang === 'bn' ? 'en' : 'bn'));
$('menu').addEventListener('click', () => { const open = $('nav-links').classList.toggle('is-open'); $('menu').setAttribute('aria-expanded', open); });
$('nav-links').addEventListener('click', e => { if (e.target.closest('a')) { $('nav-links').classList.remove('is-open'); $('menu').setAttribute('aria-expanded', 'false'); } });
const links = [...document.querySelectorAll('#nav-links a')];
const seen = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) links.forEach(l => l.classList.toggle('is-on', l.hash === '#' + en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
links.forEach(l => { const t = document.querySelector(l.hash); if (t) seen.observe(t); });
const tabs = [...document.querySelectorAll('[role="tab"]')];
tabs.forEach(t => t.addEventListener('click', () => tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); $(o.getAttribute('aria-controls')).hidden = !on; })));
$('details-open').addEventListener('click', () => $('details').showModal());

let saved = null;
try { saved = localStorage.getItem('lp:lang'); } catch {}
setLang(new URLSearchParams(location.search).get('lang') || saved || 'en');
