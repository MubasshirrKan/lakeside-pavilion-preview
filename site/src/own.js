// "Own a piece of the property": 400 katha (288,000 sq ft) divided into 33,000 equal shares at ৳495,000.
// Land per share is kept as an exact fraction (96/11 sq ft, 2/165 katha): every result is computed from the
// integer numerator with a single division, so 33,000 shares come out at exactly 288,000 sq ft and 400 katha.
import { getLang } from './i18n.js';
import { track } from './track.js';

export const LAND = { katha: 400, sqft: 288000, shares: 33000, price: 495000 };
const SQFT = { num: 96, den: 11 }, KATHA = { num: 2, den: 165 };   // 288000/33000 and 400/33000, reduced
const PER_CELL = 100;                                               // 330 squares × 100 shares = 33,000

export function landFor(n) {
  return { sqft: (n * SQFT.num) / SQFT.den, katha: (n * KATHA.num) / KATHA.den, price: n * LAND.price };
}

export function initOwn({ reduced }) {
  const form = document.getElementById('own-calc'); if (!form) return;
  const input = form.querySelector('#own-n'), out = { sqft: form.querySelector('#own-sqft'), katha: form.querySelector('#own-katha'), price: form.querySelector('#own-price') };
  const cells = document.getElementById('own-cells');
  if (cells) {
    const total = LAND.shares / PER_CELL, frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) { const c = document.createElement('i'); c.style.setProperty('--i', String((i % 30) + Math.floor(i / 30) * 2)); frag.appendChild(c); }
    cells.appendChild(frag);
    if (reduced) cells.classList.add('is-in');
    else new IntersectionObserver(([e], io) => { if (e.isIntersecting) { cells.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.3 }).observe(cells);
  }
  const clamp = v => Math.min(LAND.shares, Math.max(1, Math.round(Number(v) || 1)));
  let t;
  const render = (fromUser) => {
    const n = clamp(input.value), r = landFor(n), loc = getLang() === 'bn' ? 'bn-BD' : 'en-US';
    out.sqft.textContent = r.sqft.toLocaleString(loc, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    out.katha.textContent = r.katha.toLocaleString(loc, { maximumFractionDigits: 6 });
    out.price.textContent = '৳' + r.price.toLocaleString(loc);
    if (cells) { const lit = Math.ceil(n / PER_CELL); [...cells.children].forEach((c, i) => c.classList.toggle('is-yours', i < lit)); }
    if (fromUser) { clearTimeout(t); t = setTimeout(() => track('share_land_calculator_used', { shares: n }), 800); }
  };
  input.addEventListener('input', () => render(true));
  input.addEventListener('change', () => { input.value = String(clamp(input.value)); render(true); });
  form.querySelectorAll('[data-own-step]').forEach(b => b.addEventListener('click', () => { input.value = String(clamp(Number(input.value) + Number(b.dataset.ownStep))); render(true); }));
  form.addEventListener('submit', e => e.preventDefault());
  window.addEventListener('lp:lang', () => render(false));
  render(false);
}
