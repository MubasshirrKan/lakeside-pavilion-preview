// Adaptive quality: watches frame time and steps rendering features down when
// the frame rate slips below ~50 fps, then back up once it has been stable.
// Tier 0 is the best; tier 4 is the survival tier that also lets embedded
// scenes fall back to pre-rendered stills.

export const TIERS = [
  { name: 'ultra', pixelRatio: 2, ao: true, bloom: true, shadow: 4096, lake: 1024, lamps: true, post: true, farDetail: true },
  { name: 'high', pixelRatio: 1.5, ao: true, bloom: true, shadow: 2048, lake: 768, lamps: true, post: true, farDetail: true },
  { name: 'medium', pixelRatio: 1.25, ao: false, bloom: true, shadow: 2048, lake: 512, lamps: true, post: true, farDetail: true },
  { name: 'low', pixelRatio: 1, ao: false, bloom: false, shadow: 1024, lake: 384, lamps: false, post: true, farDetail: false },
  { name: 'minimal', pixelRatio: 0.75, ao: false, bloom: false, shadow: 0, lake: 256, lamps: false, post: false, farDetail: false },
];

export function createQualityMonitor({ apply, reduced = false, initial = 1, min = 0, max = 4, onFallback } = {}) {
  const state = { tier: initial, min, max, manual: null, ema: 16, stableFor: 0, slowFor: 0, lastChange: performance.now(), frames: 0, minimalFor: 0, fallbackSent: false, paused: false };
  const dpr = Math.min(devicePixelRatio || 1, 2);

  function settings(tier) {
    const t = TIERS[tier];
    return { ...t, pixelRatio: Math.min(t.pixelRatio, dpr) };
  }
  function set(tier, reason = 'auto') {
    tier = Math.max(state.min, Math.min(state.max, tier));
    if (tier === state.tier && reason !== 'init') return;
    state.tier = tier; state.lastChange = performance.now(); state.stableFor = 0; state.slowFor = 0;
    apply?.(settings(tier), tier, reason);
  }
  function frame(dt) {
    if (state.paused) return;
    const ms = dt * 1000;
    if (ms > 250) return; // tab switch / hitch
    state.frames++;
    state.ema += (ms - state.ema) * 0.08;
    const since = performance.now() - state.lastChange;
    if (since < 1800 || state.frames < 30) return;
    if (state.manual !== null) return;
    if (state.ema > 20) { state.slowFor += dt; state.stableFor = 0; } else if (state.ema < 11.5) { state.stableFor += dt; state.slowFor = 0; } else { state.slowFor = Math.max(0, state.slowFor - dt); }
    if (state.slowFor > 1.2 && state.tier < state.max) set(state.tier + 1, 'slow');
    else if (state.stableFor > 6 && state.tier > state.min) set(state.tier - 1, 'stable');
    if (state.tier === 4 && state.ema > 24) { state.minimalFor += dt; if (state.minimalFor > 4 && !state.fallbackSent) { state.fallbackSent = true; onFallback?.(state); } } else state.minimalFor = 0;
  }
  function setManual(tier) {
    state.manual = tier; if (tier !== null) set(tier, 'manual');
  }
  return {
    state, TIERS, settings, frame, set, setManual,
    setRange(lo, hi) { state.min = lo; state.max = hi; set(state.tier, 'range'); },
    pause(on) { state.paused = on; },
    fps() { return 1000 / state.ema; },
    init() { set(state.tier, 'init'); },
  };
}
