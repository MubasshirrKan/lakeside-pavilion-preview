// Hero investor voices (demo testimonials). One card at a time: cross-fade, portrait ring draw and a
// progress bar that times the auto-advance. Pauses on hover/focus, when the tab is hidden and when the hero
// is off screen. Under prefers-reduced-motion nothing advances on its own; the portrait buttons still switch cards.
import { track } from './track.js';

const DWELL = 7000;

export function initTrust({ reduced }) {
  const root = document.getElementById('trust'); if (!root) return;
  const cards = [...root.querySelectorAll('.trust-card')], dots = [...root.querySelectorAll('[data-testi-to]')];
  const bar = root.querySelector('.trust__progress span');
  if (cards.length < 2) return;
  root.style.setProperty('--trust-dwell', DWELL + 'ms');
  let cur = 0, timer = 0, startedAt = 0, remaining = DWELL, hover = false, visible = true;

  const show = (i, user = false) => {
    i = (i + cards.length) % cards.length;
    if (i === cur && !user) return;
    cards.forEach((c, k) => { c.classList.toggle('is-active', k === i); c.toggleAttribute('aria-hidden', k !== i); });
    dots.forEach((d, k) => { d.classList.toggle('is-active', k === i); d.setAttribute('aria-pressed', String(k === i)); });
    cur = i; remaining = DWELL;
    if (user) track('testimonial_selected', { index: i, region: cards[i].dataset.region });
    restartBar(); schedule();
  };
  const restartBar = () => { if (!bar || reduced) return; root.classList.remove('is-timing'); void bar.offsetWidth; root.classList.add('is-timing'); };
  const playing = () => !reduced && !hover && visible && !document.hidden;
  const schedule = () => {
    clearTimeout(timer); timer = 0;
    root.classList.toggle('is-paused', !playing());
    if (!playing()) return;
    startedAt = performance.now();
    timer = setTimeout(() => { timer = 0; show(cur + 1); }, remaining);
  };
  const pause = () => { if (timer) { remaining = Math.max(400, remaining - (performance.now() - startedAt)); clearTimeout(timer); timer = 0; } root.classList.add('is-paused'); };
  const resume = () => { if (playing()) schedule(); };

  dots.forEach(d => d.addEventListener('click', () => show(Number(d.dataset.testiTo), true)));
  root.querySelector('.trust__dots')?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); show(cur + (e.key === 'ArrowRight' ? 1 : -1), true); dots[cur].focus();
  });
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; pause(); } });
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; resume(); } });
  root.addEventListener('focusin', () => { hover = true; pause(); });
  root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) { hover = false; resume(); } });
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  // horizontal swipe on touch screens
  let x0 = null;
  root.querySelector('.trust__stage')?.addEventListener('pointerdown', e => { x0 = e.clientX; });
  root.querySelector('.trust__stage')?.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1), true); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? resume() : pause(); }, { threshold: 0.15 }).observe(document.getElementById('hero') || root);

  restartBar(); schedule();
}
