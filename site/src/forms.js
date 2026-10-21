import { track, getAttribution, decorateUrl } from './track.js';
import { PLATFORM_PATHS, platformUrl } from './config.js';

// --- Share rules (indicative; management publishes the live price in the portal) ---
export const RULES = { sharePrice: 10000, lowRate: 0.06, highRate: 0.12, maturityMonths: 12, windows: ['May', 'November'] };
const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const money = n => '৳ ' + fmt.format(Math.round(n));

export function initCalculator() {
  const form = document.getElementById('calc'); if (!form) return;
  const amount = form.querySelector('#calc-amount'), years = form.querySelector('#calc-years'), yOut = form.querySelector('#calc-years-out');
  const shares = form.querySelector('#calc-shares'), low = form.querySelector('#calc-low'), high = form.querySelector('#calc-high');
  let t;
  const update = (fromUser) => {
    const a = Math.max(0, Number(amount.value) || 0), y = Number(years.value) || 1;
    yOut.value = y; yOut.textContent = y;
    shares.textContent = fmt.format(Math.floor(a / RULES.sharePrice));
    low.textContent = money(a * Math.pow(1 + RULES.lowRate, y));
    high.textContent = money(a * Math.pow(1 + RULES.highRate, y));
    if (fromUser) { clearTimeout(t); t = setTimeout(() => track('calculator_used', { amount: a, years: y }), 800); }
  };
  amount.addEventListener('input', () => update(true)); years.addEventListener('input', () => update(true));
  form.addEventListener('submit', e => e.preventDefault());
  update(false);
}

// --- Leads: stored locally and handed to the main session through the lp:lead event ---
function saveLead(lead) {
  const full = { id: 'lead_' + Date.now().toString(36), ts: new Date().toISOString(), source: 'landing', lang: document.documentElement.lang, attribution: getAttribution(), ...lead };
  try { const list = JSON.parse(localStorage.getItem('lp:leads') || '[]'); list.push(full); localStorage.setItem('lp:leads', JSON.stringify(list)); } catch {}
  window.dispatchEvent(new CustomEvent('lp:lead', { detail: full }));
  return full;
}
function validate(form, errorEl) {
  const problems = [];
  for (const el of form.querySelectorAll('input, select')) {
    if (el.type === 'radio') continue;
    if (!el.checkValidity()) {
      const label = el.closest('label')?.querySelector('span')?.textContent || el.name;
      problems.push(label);
      el.setAttribute('aria-invalid', 'true');
    } else el.removeAttribute('aria-invalid');
  }
  if (problems.length) { errorEl.textContent = (document.documentElement.lang === 'bn' ? 'অনুগ্রহ করে ঠিক করুন: ' : 'Please check: ') + problems.join(', '); errorEl.hidden = false; return false; }
  errorEl.hidden = true; return true;
}

export function initLeadForm() {
  const form = document.getElementById('lead-form'); if (!form) return;
  const err = document.getElementById('lead-error'), ok = document.getElementById('lead-ok');
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate(form, err)) return;
    const d = Object.fromEntries(new FormData(form).entries());
    const lead = saveLead({ kind: 'enquiry', name: d.name.trim(), phone: d.phone.trim(), email: (d.email || '').trim(), interest: d.interest, budget: d.budget, contactTime: d.contactTime });
    track('lead_submitted', { interest: lead.interest, budget: lead.budget, contactTime: lead.contactTime, kind: 'enquiry' });
    form.querySelectorAll('input, select, button').forEach(el => { if (el.type !== 'submit') el.disabled = true; });
    form.querySelector('button[type="submit"]').hidden = true; ok.hidden = false;
  });
}

export function initDownloads() {
  const gate = document.getElementById('gate'); if (!gate || !gate.showModal) return;
  const form = document.getElementById('gate-form'), title = document.getElementById('gate-title'), err = document.getElementById('gate-error');
  const names = { brochure: 'Brochure', 'investor-guide': 'Investor guide to Lakeside Pavilion', 'paperwork-checklist': 'Paperwork checklist' };
  let current = null;
  document.querySelectorAll('[data-download]').forEach(btn => btn.addEventListener('click', () => { current = btn.dataset.download; title.textContent = names[current] || current; err.hidden = true; form.reset(); gate.showModal(); }));
  document.getElementById('gate-cancel').addEventListener('click', () => gate.close());
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate(form, err)) return;
    const d = Object.fromEntries(new FormData(form).entries());
    saveLead({ kind: 'magnet', magnet: current, name: d.name.trim(), phone: d.phone.trim(), email: (d.email || '').trim() });
    track('brochure_download', { file: current });
    gate.close();
    const note = document.querySelector('#downloads .note');
    if (note) note.textContent = document.documentElement.lang === 'bn' ? 'ধন্যবাদ। লিংকটি এসএমএস বা ইমেইলে যাচ্ছে।' : `Thank you. The ${names[current] || 'file'} link is on its way by SMS or email.`;
    const docs = document.getElementById('dl-docs'); if (docs) { docs.hidden = false; const a = docs.querySelector('a'); if (a) a.href = decorateUrl(platformUrl(PLATFORM_PATHS.market)); }
  });
}

export function initFaqTracking() {
  document.querySelectorAll('details.faq').forEach(d => d.addEventListener('toggle', () => { if (d.open) track('faq_opened', { id: d.dataset.faq }); }));
}

export function initViewerLinks(viewerBase) {
  const base = viewerBase.replace(/\/?$/, '/');
  // The only link to the 3D viewer on the landing page: the "Explore in 3D" pill under the interior wall.
  document.querySelectorAll('[data-viewer-link]').forEach(a => { a.href = decorateUrl(base); a.target = '_blank'; a.rel = 'noopener'; });
  document.querySelectorAll('[data-track]').forEach(el => el.addEventListener('click', () => track(el.dataset.track, { href: el.getAttribute('href') || undefined })));
}

// Landing → platform: every [data-platform="<key or path>"] anchor points at PLATFORM_URL with the visitor's utm_* and ref carried over.
// Demo entry (client decision 2026-10-19): the platform accepts ?as=investor|owner|admin and opens already signed in,
// so no registration walk-through is needed during a demonstration. Every platform link except Sign in carries it.
const DEMO_ROLE_PARAM = 'as';
function withDemoRole(url, key) {
  try {
    const u = new URL(url, location.href);
    if (key === 'login') return u.toString();
    if (!u.searchParams.has(DEMO_ROLE_PARAM)) u.searchParams.set(DEMO_ROLE_PARAM, key === 'owner' ? 'owner' : key === 'admin' ? 'admin' : 'investor');
    if (key === 'register') u.pathname = new URL(platformUrl('/'), location.href).pathname;
    return u.toString();
  } catch { return url; }
}
export function initPlatformLinks() {
  document.querySelectorAll('[data-platform]').forEach(a => {
    const key = a.dataset.platform; const path = PLATFORM_PATHS[key] || key;
    a.href = withDemoRole(decorateUrl(platformUrl(path)), key);
  });
  // the register hand-off re-reads attribution at click time so a utm captured on this visit is always attached
  document.querySelectorAll('[data-platform="register"]').forEach(a => a.addEventListener('click', () => { a.href = withDemoRole(decorateUrl(platformUrl(PLATFORM_PATHS.register)), 'register'); }));
}

// --- Sample live feed (flagged sample data) ---
export function initFeed() {
  const feed = document.getElementById('feed'); if (!feed) return;
  const samples = [['04', 'R. C. bought shares · Dhanmondi'], ['09', 'A. K. bought shares · Toronto'], ['06', 'S. H. sold back · Mirpur'], ['12', 'T. A. bought shares · Chattogram'], ['01', 'N. R. bought shares · Dubai']];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    const [av, text] = samples[i++ % samples.length];
    const li = document.createElement('li'); li.className = 'is-new';
    li.innerHTML = `<span class="avatar"><picture><source type="image/avif" srcset="/img/avatar-${av}-256.avif"><img src="/img/avatar-${av}-256.webp" width="28" height="28" alt="" loading="lazy"></picture></span><span></span>`;
    li.lastElementChild.textContent = text;
    feed.prepend(li); while (feed.children.length > 3) feed.lastElementChild.remove();
  }, 6000);
}
