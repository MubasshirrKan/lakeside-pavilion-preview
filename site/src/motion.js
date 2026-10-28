// Scroll motion implemented row by row from site/MOTION-SPEC.md. Every pinned chapter is a tall section
// with a sticky `.stick` stage; a scrubbed timeline runs across the section's scroll length.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWall } from './wall.js';
import { track } from './track.js';

gsap.registerPlugin(ScrollTrigger);
const EASE_OUT = 'expo.out', EASE_INOUT = 'power2.inOut', EASE_IN = 'power2.in';
const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => [...r.querySelectorAll(s)];
const vw = n => `${n}vw`, vh = n => `${n}vh`;

function scrub(trigger, tl, extra = {}) {
  return ScrollTrigger.create({ trigger, start: 'top top', end: 'bottom bottom', scrub: 0.8, animation: tl, ...extra });
}

// T1–T2a hero
function hero() {
  const s = q('#hero'); if (!s) return;
  const pics = qa('.hero__pic', s), img = qa('.hero__pic img', s);
  gsap.to(img, { scale: 1.03, duration: 20, ease: 'none', repeat: -1, yoyo: true, transformOrigin: '50% 45%' }); // T1a idle
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(pics, { scale: 1 }, { scale: 1.9, duration: 1, ease: EASE_IN, transformOrigin: '50% 45%' }, 0)                 // T1b
    .to(q('.hero__text', s), { opacity: 0, yPercent: -8, duration: 0.4, ease: EASE_IN }, 0)                                // T1c
    .to(q('.hero__bottom', s), { opacity: 0, duration: 0.3 }, 0)
    .to(q('.trust', s), { autoAlpha: 0, y: -24, duration: 0.3, ease: EASE_IN }, 0)
    .fromTo(q('.hero__tagline-big', s), { opacity: 0, scale: 1, x: 0 }, { opacity: 1, scale: 1.3, x: '-2vw', duration: 0.25, ease: EASE_INOUT }, 0.15) // T1d
    .to(q('.hero__tagline-big', s), { opacity: 0, scale: 1.6, x: '-6vw', duration: 0.25, ease: EASE_INOUT }, 0.4)
    .to(q('.mist--hero', s), { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0.65);                                     // T2a
  scrub(s, tl);
}

// T2b–T4 mist chapter → statement. Three photographs (thick → medium → thin mist) cross-fade as the user scrolls,
// each drifting up in scale so the towers keep emerging; then the near-black statement with gold lines.
function mistChapter() {
  const s = q('#create'); if (!s) return;
  const l1 = q('.mistlayer--1', s), l2 = q('.mistlayer--2', s), l3 = q('.mistlayer--3', s);
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // Sequence (fix-2): thick-mist photograph → gives way to the living fog clip (mist.mp4, framed exactly like mist-02) → the
  // medium photograph takes over in the same framing → the thin photograph. Nothing fades in at a different scale than the layer under it.
  tl.fromTo(l1, { scale: 1.12 }, { scale: 1.06, duration: 0.2 }, 0)
    .to(l1, { opacity: 0, duration: 0.07, ease: EASE_INOUT }, 0.05)   // short dissolve: the two framings differ, so the overlap is kept brief
    .fromTo(l2, { opacity: 0, scale: 1 }, { opacity: 1, scale: 1, duration: 0.1, ease: EASE_INOUT }, 0.32).to(l2, { scale: 1.04, duration: 0.3 }, 0.32)
    .fromTo(l3, { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1.06, duration: 0.12, ease: EASE_INOUT }, 0.48).to(l3, { scale: 1.0, duration: 0.3 }, 0.48)
    .fromTo(q('.fog--1', s), { xPercent: -4, opacity: .8 }, { xPercent: 4, opacity: 0, duration: 0.6 }, 0)
    .fromTo(q('.fog--2', s), { xPercent: 3, opacity: .8 }, { xPercent: -3, opacity: 0, duration: 0.6 }, 0)
    .fromTo(q('.eyebrow--spaced', s), { opacity: 0 }, { opacity: 0.7, duration: 0.08, ease: 'power2.out' }, 0.05)            // T2b
    .fromTo(q('.italic-caption', s), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.08, ease: EASE_OUT }, 0.14)      // T3
    .to(q('.italic-caption', s), { y: -6, duration: 0.35 }, 0.22)                                                           // T3b
    .to(q('.mistchapter__caption', s), { opacity: 0, duration: 0.08, ease: EASE_IN }, 0.52)                                  // T4b
    .to(q('.mistchapter__media', s), { opacity: 0, duration: 0.12, ease: EASE_IN }, 0.62)                                    // T4a
    .fromTo(q('.statement', s), { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'power2.out' }, 0.7)
    .fromTo(qa('.goldline--v', s), { scaleY: 0 }, { scaleY: 1, duration: 0.2, ease: EASE_INOUT, stagger: 0.03 }, 0.74)
    .fromTo(qa('.goldline--h', s), { scaleX: 0 }, { scaleX: 1, duration: 0.2, ease: EASE_INOUT, stagger: 0.03 }, 0.8)
    .fromTo(q('.statement__line', s), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.1, ease: EASE_OUT }, 0.78)
    .fromTo(q('.statement__sub', s), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.1, ease: EASE_OUT }, 0.84);
  scrub(s, tl);
}

// T5–T6 towers push-in
function towers() {
  const s = q('#towers'); if (!s) return;
  const p = n => q(`.push--${n}`, s);
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(p(1), { scale: 1 }, { scale: 1.6, duration: 0.42, ease: EASE_IN }, 0)
    .to(p(1), { opacity: 0, duration: 0.1 }, 0.32)
    .fromTo(p(2), { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1.08, duration: 0.1 }, 0.3).to(p(2), { scale: 1.3, duration: 0.3, ease: 'power1.in' }, 0.3)
    .to(p(2), { opacity: 0, duration: 0.1 }, 0.56)
    .fromTo(p(3), { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1.06, duration: 0.1 }, 0.54).to(p(3), { scale: 1.25, duration: 0.3, ease: 'power1.in' }, 0.54)
    .to(p(3), { opacity: 0, duration: 0.1 }, 0.8)
    .fromTo(p(4), { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1.12, duration: 0.1 }, 0.78).to(p(4), { scale: 1.0, duration: 0.22, ease: 'power2.out' }, 0.78)
    .fromTo(q('.caption__line', s), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.08, ease: EASE_OUT }, 0.86);
  scrub(s, tl);
}

// T8–T10 curved wall + sleep
function wall() {
  const s = q('#inside'); if (!s) return;
  const stage = q('.wall__stage', s), canvas = q('#wall-canvas', s), title = q('#wall-title', s), cards = qa('.glass', s), sleep = q('#sleep', s);
  const grid = q('#wall-grid', s);
  let gl = null;
  const imgs = qa('img', grid);
  const srcs = imgs.map(im => im.currentSrc || im.src).filter(Boolean);
  if (srcs.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gl = createWall(canvas, srcs, { rows: 3, cols: 4 });
    if (gl) s.classList.add('has-gl');
  }
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(stage, { yPercent: 18, scale: 0.92, opacity: 0 }, { yPercent: 0, scale: 1, opacity: 1, duration: 0.08, ease: 'power3.out' }, 0)   // T8a
    .fromTo(title, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'power2.out' }, 0.04)                                                 // T8b
    .to(title, { scale: 1.5, opacity: 0, duration: 0.05, ease: EASE_IN }, 0.12);                                                            // T8c
  const start = 0.18, end = 0.82, win = (end - start) / cards.length;
  cards.forEach((c, i) => {
    const t0 = start + i * win;
    tl.fromTo(c, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.03, ease: EASE_OUT, onStart: () => c.classList.add('is-active'), onReverseComplete: () => c.classList.remove('is-active') }, t0);   // T8d / T9b in
    if (i < cards.length - 1) tl.to(c, { opacity: 0, y: -10, duration: 0.02, ease: EASE_INOUT, onComplete: () => c.classList.remove('is-active'), onReverseComplete: () => c.classList.add('is-active') }, t0 + win - 0.02);  // T9b out
    else tl.to(c, { opacity: 0, y: -10, duration: 0.02 }, end);
  });
  const wallState = { p: 0, curve: 1, scale: 1 };
  tl.to(wallState, { p: 1, duration: end - 0.1, onUpdate: () => gl?.setProgress(wallState.p) }, 0.1)                                      // T9a
    .to(wallState, { curve: 0, scale: 0.55, duration: 0.06, ease: EASE_INOUT, onUpdate: () => { gl?.setCurve(wallState.curve); gl?.setScale(wallState.scale); } }, 0.82)   // T10a
    .to(grid, { scale: 0.55, duration: 0.06, ease: EASE_INOUT }, 0.82)
    .to(stage, { filter: 'blur(24px) brightness(.6)', duration: 0.06, ease: EASE_IN }, 0.88)                                                // T10b
    .fromTo(sleep, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'power2.out' }, 0.88)                                               // T10c
    .to(sleep, { opacity: 0, duration: 0.03, ease: EASE_IN }, 0.97);                                                                        // T10e
  scrub(s, tl, { onToggle: st => { if (st.isActive) gl?.start(); else gl?.stop(); }, onUpdate: st => s.classList.toggle('is-on', st.progress > 0.1 && st.progress < 0.84) });
  if (gl) ScrollTrigger.create({ trigger: s, start: 'top bottom', end: 'bottom top', onToggle: st => st.isActive ? gl.start() : gl.stop() });
}

// T11 pano + T12/T13 day bento
function day() {
  const pano = q('.pano-outer'); if (pano) {
    const line = q('.pano__line', pano), clip = q('.pano__clip', pano), img = q('.pano__pic img', pano), eb = q('.pano__eyebrow', pano);
    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.fromTo(line, { opacity: 0, scaleX: 0.15 }, { opacity: 1, duration: 0.04 }, 0)                                 // T11a
      .to(line, { scaleX: 1, duration: 0.2, ease: EASE_INOUT }, 0.06)                                                // T11b
      .fromTo(clip, { clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0% 0 0% 0)', duration: 0.14, ease: 'power3.out' }, 0.28)  // T11c
      .to(line, { opacity: 0, duration: 0.05 }, 0.3)
      .fromTo(eb, { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.4)
      .fromTo(img, { xPercent: 0 }, { xPercent: -6, duration: 0.55 }, 0.45);                                         // T11d
    scrub(pano, tl);
  }
  const outer = q('.daybento-outer'), track = q('#daytrack'), dots = qa('.daydots li');
  if (outer && track && innerWidth >= 900) {
    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.to({}, { duration: 0.25 })
      .to(track, { xPercent: -33.333, duration: 0.1, ease: EASE_INOUT })                                             // T13
      .to({}, { duration: 0.25 })
      .to(track, { xPercent: -66.666, duration: 0.1, ease: EASE_INOUT })
      .to({}, { duration: 0.3 });
    scrub(outer, tl, { snap: { snapTo: [0, 0.35, 0.7, 1], duration: { min: 0.3, max: 0.8 }, ease: EASE_INOUT }, onUpdate: st => { const i = st.progress < 0.3 ? 0 : st.progress < 0.65 ? 1 : 2; dots.forEach((d, k) => d.classList.toggle('is-active', k === i)); } });
  }
}

// T16–T18 arrive: horizontal strip split (Arrive → Gather) → strips collapse to a gold line over the dimmed day photograph → map slit-reveal.
function arrive() {
  const s = q('#arrive'); if (!s) return;
  const hs = qa('#strips-h .strip', s), under = q('.arrive__under', s), cap1 = q('#arrive-cap-1', s), cap2 = q('#arrive-cap-2', s);
  const stripA = qa('#strips-h .strip__a', s), stripB = qa('#strips-h .strip__b', s);
  const goldv = q('#goldv', s), gline = q('.goldv__line', s), pin = q('.goldv__pin', s), pinLabel = q('.goldv__pin b', s);
  const map = q('#map', s), clip = q('.map__clip', s), mimg = q('.map__pic img', s), routes = qa('.map__route', s), mpin = q('.map__pin', s);
  const odd = hs.filter((_, i) => i % 2 === 0), even = hs.filter((_, i) => i % 2 === 1);
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(odd, { x: '-28vw', opacity: 0 }, { x: 0, opacity: 1, duration: 0.08, ease: 'power3.out', stagger: 0.006 }, 0)      // T16b
    .fromTo(even, { x: '28vw', opacity: 0 }, { x: 0, opacity: 1, duration: 0.08, ease: 'power3.out', stagger: 0.006 }, 0.003)
    .fromTo(cap1, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.06, ease: EASE_OUT }, 0.06)                            // T16c
    .to(odd, { x: '-4vw', duration: 0.16 }, 0.12).to(even, { x: '4vw', duration: 0.16 }, 0.12)                                    // T16d
    .to(cap1, { opacity: 0, y: -10, duration: 0.04, ease: EASE_IN }, 0.3)
    .to(odd, { x: '-24vw', duration: 0.16, ease: EASE_INOUT, stagger: 0.006 }, 0.3).to(even, { x: '24vw', duration: 0.16, ease: EASE_INOUT, stagger: 0.006 }, 0.3)  // T16e
    .to(stripA, { opacity: 0, duration: 0.08, ease: EASE_INOUT }, 0.36).to(stripB, { opacity: 1, duration: 0.08, ease: EASE_INOUT }, 0.36)   // image swap mid-move
    .to(odd, { x: '-6vw', duration: 0.12, ease: EASE_INOUT }, 0.46).to(even, { x: '6vw', duration: 0.12, ease: EASE_INOUT }, 0.46)
    .fromTo(cap2, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.05, ease: EASE_OUT }, 0.48)
    .to(cap2, { opacity: 0, y: -10, duration: 0.04, ease: EASE_IN }, 0.62)
    .fromTo(under, { opacity: 0 }, { opacity: 1, duration: 0.06 }, 0.6)                                                           // dimmed photograph under the line
    .to(hs, { scaleX: 0, opacity: 0, filter: 'blur(10px)', transformOrigin: '62vw 50%', duration: 0.06, ease: EASE_IN }, 0.64)   // T17a
    .fromTo(goldv, { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.66)
    .fromTo(gline, { scaleY: 1 }, { scaleY: 0.04, transformOrigin: '50% 0', duration: 0.06, ease: EASE_INOUT }, 0.68)             // T17b
    .to(gline, { opacity: 0, duration: 0.02 }, 0.74)
    .fromTo(pin, { scale: 0 }, { scale: 1, duration: 0.03, ease: EASE_OUT }, 0.74)                                                // T17c
    .fromTo(pinLabel, { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.76)
    .set(map, { opacity: 1 }, 0.8)
    .fromTo(clip, { clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 0.08, ease: EASE_INOUT, onStart: () => map.classList.add('is-on'), onReverseComplete: () => map.classList.remove('is-on') }, 0.8)  // T18a
    .to(goldv, { opacity: 0, duration: 0.03 }, 0.84)
    .to(under, { opacity: 0, duration: 0.04 }, 0.86)
    .to(routes, { strokeDashoffset: 0, duration: 0.14, ease: EASE_INOUT, stagger: 0.03 }, 0.83)                                   // T18b
    .fromTo(mpin, { scale: 0 }, { scale: 1, duration: 0.03, ease: EASE_OUT }, 0.92)
    .fromTo(mimg, { scale: 1 }, { scale: 1.06, duration: 0.2 }, 0.8);                                                             // T18d
  scrub(s, tl);
}

// T23–T24 finale + footer
function finale() {
  const s = q('#finale'); if (!s) return;
  const night = q('.finale__night', s), nimg = q('.finale__night img', s), inner = q('.finale__inner', s), heroL = q('.finale__hero', s), wash = q('.wash', s), text = q('.finale__line', s);
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(text, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.04, ease: 'power3.out' }, 0)                     // T23b
    .fromTo(nimg, { scale: 1, yPercent: 0 }, { scale: 1.35, yPercent: -4, duration: 0.3 }, 0.03)                           // T23c
    .to(text, { x: '-6vw', y: '10vh', duration: 0.3 }, 0.03)
    .to(nimg, { scale: 1.8, filter: 'blur(6px)', duration: 0.09, ease: EASE_IN }, 0.33)                                    // T23d
    .to(wash, { opacity: 0.9, duration: 0.09, ease: EASE_IN }, 0.33)
    .to(text, { opacity: 0, duration: 0.06 }, 0.33)
    .fromTo(inner, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1.15, duration: 0.06, ease: 'power2.out' }, 0.41)       // T23e
    .to(wash, { opacity: 0, duration: 0.06, ease: 'power2.out' }, 0.42)
    .to(night, { opacity: 0, duration: 0.02 }, 0.44)
    .to(inner, { scale: 1, duration: 0.1, ease: 'power2.out' }, 0.48)                                                     // T23f
    .fromTo(heroL, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.08, ease: EASE_INOUT }, 0.56);          // T23g / T24c
  scrub(s, tl);
  const footer = q('.footer', s);
  let done = false;
  ScrollTrigger.create({ trigger: footer, start: 'top 60%', onEnter: () => { if (done) return; done = true; revealLetters(q('.footer__wordmark', s), 70, 250); gsap.fromTo(qa('.footer__top > *, .footer__bottom > *, .footer__risk', s), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, ease: EASE_OUT, stagger: 0.06, delay: 0.4 }); } });
}

// T19b / T24a letter reveals
export function splitLetters(el) {
  if (!el || el.dataset.split) return;
  const text = el.textContent; el.dataset.split = '1'; el.setAttribute('aria-label', text.trim()); el.textContent = '';
  // words are inline-block so a line can only break between words (a real space); letters inside are the reveal units
  text.trim().split(/\s+/).forEach((word, i) => {
    if (i) el.appendChild(document.createTextNode(' '));
    const w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
    for (const ch of word) { const sp = document.createElement('span'); sp.className = 'ch'; sp.textContent = ch; w.appendChild(sp); }
    el.appendChild(w);
  });
}
function revealLetters(el, stagger = 20, each = 120) {
  if (!el) return; splitLetters(el);
  const chars = qa('.ch', el); if (!chars.length) return;
  const order = el.classList.contains('footer__wordmark') ? chars : chars.slice().sort(() => Math.random() - 0.5);   // T19b random, T24a left → right
  order.forEach((c, i) => setTimeout(() => { c.style.transitionDuration = each + 'ms'; c.classList.add('is-on'); }, i * stagger));
}

// T22 card fade-up for everything else
function reveal() {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      const el = e.target;
      const group = el.closest('.reveal-group');
      if (group) { const sib = qa('.reveal', group); el.style.transitionDelay = `${Math.min(sib.indexOf(el), 10) * 120}ms`; }
      el.classList.add('is-in'); io.unobserve(el);
      el.querySelectorAll('[data-count]').forEach(countUp);
      const ring = el.querySelector('.ring__fg'); if (ring) { const p = Number(ring.dataset.progress) || 0; ring.style.strokeDashoffset = String(339.3 * (1 - p / 100)); }
    }
  }, { threshold: 0.2, rootMargin: '0px 0px -5% 0px' });
  qa('.reveal').forEach(el => io.observe(el));
}
function countUp(el) {
  const target = Number(el.dataset.count); if (!target || el.dataset.counted) return; el.dataset.counted = '1';
  const fmt = el.dataset.format === 'k' ? v => Math.round(v / 1000) + 'k' : v => Math.round(v).toLocaleString('en-IN');
  const o = { v: 0 }; gsap.to(o, { v: target, duration: 0.9, ease: EASE_OUT, onUpdate: () => { el.textContent = fmt(o.v); } });
}

// Persistent interface: chapter label, dark/light header, side menu visibility
function chrome() {
  const idx = q('#chapter-index'), name = q('#chapter-name'), menu = q('#chapter-menu'), body = document.body;
  const sections = qa('[data-chapter-name]');
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      const s = e.target; const i = s.dataset.chapterIndex, n = s.dataset.chapterName;
      if (idx.textContent !== i || name.dataset.en !== n) { idx.textContent = i; name.textContent = n; name.dataset.en = n; }
      body.classList.toggle('has-chapter', i !== '00');
      body.classList.toggle('at-hero', s.id === 'hero');
      track('chapter_viewed', { chapter: s.id });
      qa('a', menu).forEach(a => a.classList.toggle('is-active', a.dataset.chapter === s.id || (s.id === 'faq' && a.dataset.chapter === 'lead')));
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  sections.forEach(s => io.observe(s));
  ScrollTrigger.create({ trigger: '#inside', start: 'top 60%', endTrigger: '.footer', end: 'top 50%', onToggle: st => menu.classList.toggle('is-visible', st.isActive) });
  // header colour follows the surface under it
  let ticking = false;
  const probe = () => { ticking = false; const el = document.elementFromPoint(Math.min(innerWidth - 10, 24), 28); const dark = !!el?.closest('.dark, .stick, .finale, .glass'); body.classList.toggle('on-dark', dark && !el?.closest('.sand, .light, .map, .card:not(.card--forest)')); };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(probe); } }, { passive: true }); probe();
}

export function initMotion({ reduced }) {
  reveal(); chrome();
  qa('[data-letters]').forEach(splitLetters);
  if (reduced) { document.body.classList.add('reduced'); qa('[data-letters] .ch').forEach(c => c.classList.add('is-on')); return; }
  hero(); mistChapter(); towers(); wall(); day(); arrive(); finale();
  addEventListener('load', () => ScrollTrigger.refresh());
}
export { ScrollTrigger, gsap };
