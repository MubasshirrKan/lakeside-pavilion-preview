// Auto-sliding gallery under the hero. Pauses on hover/focus, when the tab is hidden and when the box is off
// screen. Under prefers-reduced-motion nothing advances on its own; arrows, dots, keys and swipe still work.
import { track } from './track.js';

const DWELL = 5000;

export function initGallery({ reduced }) {
  const root = document.getElementById('gallery-box'); if (!root) return;
  const track_ = root.querySelector('.gallery__track'), slides = [...root.querySelectorAll('.gallery__slide')];
  const dotsWrap = root.querySelector('.gallery__dots');
  if (slides.length < 2) return;
  let cur = 0, timer = 0, hover = false, visible = true;

  const dots = slides.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gallery__dot'; b.setAttribute('aria-label', `Photo ${i + 1} of ${slides.length}`);
    b.addEventListener('click', () => show(i, true));
    dotsWrap.append(b);
    return b;
  });
  const show = (i, user = false) => {
    cur = (i + slides.length) % slides.length;
    track_.style.transform = `translate3d(${-cur * 100}%, 0, 0)`;
    slides.forEach((s, k) => s.toggleAttribute('aria-hidden', k !== cur));
    dots.forEach((d, k) => { d.classList.toggle('is-active', k === cur); d.setAttribute('aria-pressed', String(k === cur)); });
    if (user) track('gallery_slide', { index: cur });
    schedule();
  };
  const playing = () => !reduced && !hover && visible && !document.hidden;
  const schedule = () => {
    clearTimeout(timer); timer = 0;
    if (playing()) timer = setTimeout(() => show(cur + 1), DWELL);
  };

  root.querySelector('[data-gallery-prev]').addEventListener('click', () => show(cur - 1, true));
  root.querySelector('[data-gallery-next]').addEventListener('click', () => show(cur + 1, true));
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1, true); }
  });
  root.addEventListener('mouseenter', () => { hover = true; schedule(); });
  root.addEventListener('mouseleave', () => { hover = false; schedule(); });
  root.addEventListener('focusin', () => { hover = true; schedule(); });
  root.addEventListener('focusout', () => { hover = false; schedule(); });
  let startX = null;
  root.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', e => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX; startX = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1), true);
  }, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }).observe(root);
  show(0);
}
