// Property shares: ৳495,000 each, 50 sq ft and approx. 0.020 decimal per share, 10% off when paid upfront.
import { getLang } from './i18n.js';
import { track } from './track.js';

export const SHARE = { price: 495000, sqft: 50, decimal: 0.02, upfrontDiscount: 0.1 };

export function shareFor(n) {
  return { sqft: n * SHARE.sqft, decimal: n * SHARE.decimal, price: n * SHARE.price, upfront: n * SHARE.price * (1 - SHARE.upfrontDiscount) };
}

export function initOwn() {
  const form = document.getElementById('own-calc'); if (!form) return;
  const input = form.querySelector('#own-n'), out = { sqft: form.querySelector('#own-sqft'), decimal: form.querySelector('#own-decimal'), price: form.querySelector('#own-price'), upfront: form.querySelector('#own-upfront') };
  const clamp = v => Math.max(1, Math.round(Number(v) || 1));
  let t;
  const render = (fromUser) => {
    const n = clamp(input.value), r = shareFor(n), loc = getLang() === 'bn' ? 'bn-BD' : 'en-US';
    out.sqft.textContent = r.sqft.toLocaleString(loc);
    out.decimal.textContent = r.decimal.toLocaleString(loc, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    out.price.textContent = '৳' + r.price.toLocaleString(loc);
    out.upfront.textContent = '৳' + r.upfront.toLocaleString(loc);
    if (fromUser) { clearTimeout(t); t = setTimeout(() => track('share_calculator_used', { shares: n }), 800); }
  };
  input.addEventListener('input', () => render(true));
  input.addEventListener('change', () => { input.value = String(clamp(input.value)); render(true); });
  form.querySelectorAll('[data-own-step]').forEach(b => b.addEventListener('click', () => { input.value = String(clamp(Number(input.value) + Number(b.dataset.ownStep))); render(true); }));
  form.addEventListener('submit', e => e.preventDefault());
  window.addEventListener('lp:lang', () => render(false));
  render(false);
}
