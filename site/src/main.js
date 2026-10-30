import Lenis from 'lenis';
import { captureAttribution, track, initScrollDepth } from './track.js';
import { initLang } from './i18n.js';
import { initCalculator, initSalesForm, initLeadForm, initDownloads, initFaqTracking, initViewerLinks, initPlatformLinks } from './forms.js';
import { initVideos } from './video.js';
import { PLATFORM_URL, VIEWER_URL, PREVIEW_ONLY } from './config.js';
import { initLightbox } from './lightbox.js';
import { initMotion, ScrollTrigger, gsap } from './motion.js';
import { initVoice } from './voice.js';
import { initChat } from './chat.js';
import { initTrust } from './trust.js';
import { initOwn } from './own.js';
import { initGallery } from './gallery.js';
import { initNav } from './nav.js';

document.body.classList.remove('no-js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

captureAttribution();
track('page_view', { reduced_motion: reduced, viewport: `${innerWidth}x${innerHeight}` });
initScrollDepth();
initLang();
initCalculator(); initSalesForm(); initLeadForm(); initDownloads(); initFaqTracking(); initViewerLinks(VIEWER_URL); initPlatformLinks(); initLightbox(); initVideos();
initTrust({ reduced }); initOwn(); initGallery({ reduced }); initNav();

// Lenis smooth scroll (MOTION-SPEC §A): disabled under prefers-reduced-motion.
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.08, duration: 1.4, wheelMultiplier: 0.9, smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.documentElement.classList.add('lenis');
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const target = document.querySelector(a.getAttribute('href')); if (!target) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(target, { offset: target.matches('.chapter, .gallery') ? -64 : 0, duration: 1.6 }); else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
});

initMotion({ reduced });
window.lp = Object.assign(window.lp || {}, { track, lenis, ScrollTrigger, platformUrl: PLATFORM_URL, viewerUrl: VIEWER_URL, version: '0.3.0' });
// Voice guide (Azure gpt-realtime over WebRTC through the local proxy) and text chat.
initVoice(); initChat();
// Hand every captured lead to the platform's API (Admin → Leads imports it); localStorage copy stays as a fallback.
window.addEventListener('lp:lead', (e) => {
  if (PREVIEW_ONLY) return; // Demo leads stay in this browser; nothing is sent or emailed.
  const d = e.detail || {};
  const body = { name: d.name, phone: d.phone, email: d.email, interest: d.interest, budgetBand: d.budgetBand, preferredTime: d.preferredTime,
    source: d.source || 'landing_form', transcript: d.transcript, lang: d.lang || document.documentElement.lang, utm: d.utm || d.attribution, createdAt: d.createdAt || d.ts || new Date().toISOString() };
  try { fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch {}
});
// Any element with data-open-voice / data-open-chat opens the overlays (the anchors only scrolled before).
document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-open-voice]');
  if (v) { e.preventDefault(); window.dispatchEvent(new CustomEvent('lp:open-voice')); return; }
  const c = e.target.closest('[data-open-chat]');
  if (c) { e.preventDefault(); window.dispatchEvent(new CustomEvent('lp:open-chat')); }
});
