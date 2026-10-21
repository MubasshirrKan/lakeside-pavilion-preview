// Omni (Google Flow) clips in `site/public/video/`, placed in [data-video] containers over the approved photograph.
// Rules (tasks/fable/B3-fix-2.md §2): no videos under prefers-reduced-motion or Save-Data (photographs only);
// lazy-load when within 1.5 viewports; pause when far away; `data-video-min` keeps the photograph below that width
// (hero: no autoplay video under 768 px); `data-video-loop="xfade"` loops with a 400 ms cross-fade between two
// stacked copies so the loop point never jumps.
const XFADE_MS = 400;
export const VIDEO_OK = !matchMedia('(prefers-reduced-motion: reduce)').matches && navigator.connection?.saveData !== true;

function setup(el) {
  if (el.dataset.ready) return el._lp;
  el.dataset.ready = '1';
  const a = el.querySelector('video'); if (!a) return null;
  const state = { el, a, b: null, front: null, raf: 0, loaded: false, mode: el.dataset.videoLoop || 'loop' };
  if (state.mode === 'xfade') {
    a.loop = false; a.removeAttribute('autoplay');
    const b = a.cloneNode(false); b.removeAttribute('poster'); b.removeAttribute('autoplay'); b.loop = false; el.appendChild(b); state.b = b;
    [a, b].forEach(v => v.addEventListener('ended', () => { if (state.front !== v) return; swap(state); }));
  } else {
    a.addEventListener('playing', () => el.classList.add('is-playing'), { once: true });
  }
  el._lp = state; return state;
}
function load(state) {
  if (state.loaded) return; state.loaded = true;
  const vids = [state.a, state.b].filter(Boolean);
  for (const v of vids) { v.src = v.dataset.src; v.load(); }
  if (state.mode === 'xfade') { state.front = state.a; state.a.addEventListener('playing', () => { state.a.classList.add('is-front'); tick(state); }, { once: true }); }
  play(state);
}
function play(state) {
  const v = state.mode === 'xfade' ? (state.front || state.a) : state.a;
  v.play().catch(() => {});
  if (state.mode === 'xfade' && state.front && !state.raf) tick(state);
}
function pause(state) {
  [state.a, state.b].forEach(v => v && !v.paused && v.pause());
  cancelAnimationFrame(state.raf); state.raf = 0;
}
// cross-fade loop: start the other copy from 0 when ≤400 ms of the active copy remain, fade it over the top, then park the old one
function tick(state) {
  cancelAnimationFrame(state.raf);
  const step = () => {
    const f = state.front; if (!f || f.paused) { state.raf = 0; return; }
    const remain = (f.duration || 8) - f.currentTime;
    if (Number.isFinite(remain) && remain <= XFADE_MS / 1000 && !state.swapping) swap(state);
    state.raf = requestAnimationFrame(step);
  };
  state.raf = requestAnimationFrame(step);
}
function swap(state) {
  const from = state.front, to = from === state.a ? state.b : state.a; if (!to) return;
  state.swapping = true;
  to.currentTime = 0;
  to.play().then(() => { to.classList.add('is-front'); from.classList.remove('is-front'); state.front = to; }).catch(() => {}).finally(() => {
    setTimeout(() => { if (state.front !== from) { from.pause(); try { from.currentTime = 0; } catch {} } state.swapping = false; }, XFADE_MS + 80);
  });
}

export function initVideos() {
  const els = [...document.querySelectorAll('[data-video]')];
  if (!els.length) return;
  if (!VIDEO_OK) { els.forEach(el => el.classList.add('video-off')); return; }
  const allowed = el => { const min = Number(el.dataset.videoMin || 0); return !min || innerWidth >= min; };
  const near = new IntersectionObserver(entries => {
    for (const e of entries) {
      const el = e.target; if (!allowed(el)) continue;
      const st = setup(el); if (!st) continue;
      if (e.isIntersecting) { load(st); play(st); } else pause(st);
    }
  }, { rootMargin: '150% 0px 150% 0px' });          // 1.5 viewports above and below
  els.forEach(el => near.observe(el));
  document.addEventListener('visibilitychange', () => { for (const el of els) { const st = el._lp; if (!st || !st.loaded) continue; document.hidden ? pause(st) : play(st); } });
}
