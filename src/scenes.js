import * as THREE from 'three';
import { makePath, ease } from './camera-paths.js';

// Scroll-ready live scenes for the landing site. The page embeds the viewer in
// an iframe with ?scene=<name>&embed=1 and drives it with postMessage
// {type:'progress', value:0..1}. See docs/viewer-api.md.

export const SCENES = {
  hero: {
    description: 'Slow idle drift around the lakefront hero view; progress adds a gentle scroll-linked zoom.',
    position: [155, 118, 245], target: [0, 30, 2], mode: 'blue', mist: 0,
  },
  approach: {
    description: 'Camera scrubbed along a slow approach from the lake to the plaza.',
    mode: 'golden', mist: 0,
    eye: [[-40, 48, 720], [90, 62, 520], [160, 84, 330], [128, 62, 225], [52, 32, 150], [8, 14, 100]],
    look: [[0, 40, 60], [0, 40, 40], [0, 36, 20], [0, 32, 10], [0, 22, 30], [0, 10, 46]],
  },
  mist: {
    description: 'Towers emerging from lake mist; progress fades the fog out and pushes in slowly.',
    mode: 'day', position: [26, 26, 330], target: [0, 38, 10],
  },
  daycycle: {
    description: 'The same plaza view scrubbed from early morning through noon, golden hour and dusk to night.',
    position: [52, 24, 122], target: [0, 12, 50],
  },
};

export function createScenes({ params, camera, controls, flight, atmosphere, post, quality, onReady, onFallback, lightMode, api }) {
  const name = params.get('scene');
  const scene = SCENES[name];
  const embed = params.get('embed') === '1';
  if (embed) document.body.classList.add('embed');
  if (!scene) return { active: null, embed, update() {}, setProgress() {}, handleMessage() { return false; }, notifyQuality() {}, fallback() {} };
  document.body.classList.add('scene-mode', `scene-${name}`);
  controls.enabled = false;
  controls.autoRotate = false;
  const state = { name, progress: THREE.MathUtils.clamp(parseFloat(params.get('progress') || '0'), 0, 1), smooth: 0, time: 0, paused: false, fallback: false };
  const path = scene.eye ? makePath(scene.eye, scene.look) : null;
  const base = scene.position ? new THREE.Vector3(...scene.position) : null;
  const baseTarget = scene.target ? new THREE.Vector3(...scene.target) : null;

  // Outbound messages go through the shared embed API (origin allow-list in embed-api.js).
  const post_ = message => api?.post(message);
  // Inbound scene messages are dispatched here by main.js after origin validation.
  function handleMessage(data) {
    switch (data.type) {
      case 'progress': if (typeof data.value === 'number' && isFinite(data.value)) state.progress = THREE.MathUtils.clamp(data.value, 0, 1); return true;
      case 'mist': if (typeof data.value === 'number') atmosphere.setMist(THREE.MathUtils.clamp(data.value, 0, 1)); return true;
      case 'pause': state.paused = !!data.value; return true;
    }
    return false;
  }

  function apply(progress, dt) {
    switch (name) {
      case 'hero': {
        state.time += dt;
        const angle = Math.sin(state.time * 0.045) * 0.09;
        const zoom = 1 - progress * 0.16;
        const offset = base.clone().sub(baseTarget).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).multiplyScalar(zoom);
        offset.y += Math.sin(state.time * 0.07) * 2.5;
        camera.position.copy(baseTarget).add(offset);
        controls.target.copy(baseTarget).add(new THREE.Vector3(0, -progress * 6, 0));
        break;
      }
      case 'approach': {
        flight.sample(path, ease.smooth(progress) * 0.999, camera.position, controls.target);
        break;
      }
      case 'mist': {
        const push = THREE.MathUtils.lerp(1, 0.78, ease.smooth(progress));
        camera.position.copy(baseTarget).add(base.clone().sub(baseTarget).multiplyScalar(push));
        controls.target.copy(baseTarget);
        atmosphere.setMist(THREE.MathUtils.clamp(1.1 - progress * 1.35, 0, 1));
        break;
      }
      case 'daycycle': {
        camera.position.copy(base); controls.target.copy(baseTarget);
        atmosphere.setTime(0.02 + progress * 0.98);
        break;
      }
    }
    camera.lookAt(controls.target);
  }

  async function init() {
    camera.fov = name === 'approach' ? 42 : 38; camera.updateProjectionMatrix();
    if (name === 'daycycle') await atmosphere.preloadAll(); else await atmosphere.setMode(scene.mode || 'golden');
    if (scene.mode) lightMode?.(scene.mode, { silent: true });
    if (name === 'mist') { await atmosphere.ensureSkiesFor(atmosphere.MODE_TIMES.day); }
    state.smooth = state.progress;
    apply(state.progress, 0);
    onReady?.(state);
    post_({ type: 'ready', scene: name, progress: state.progress });
  }

  function fallback(reason) {
    if (state.fallback) return; state.fallback = true;
    const still = `/cinematic/${name}.jpg`;
    document.body.classList.add('scene-fallback');
    const img = document.getElementById('scene-fallback');
    if (img) { img.src = still; img.hidden = false; }
    post_({ type: 'fallback', scene: name, still, reason });
    onFallback?.(reason);
  }

  return {
    active: name, embed, state, init, fallback, handleMessage,
    update(dt) {
      if (state.paused) return;
      // Smooth the incoming scroll value so scrubbing never jitters.
      state.smooth += (state.progress - state.smooth) * Math.min(1, dt * 6);
      apply(state.smooth, dt);
    },
    setProgress(v) { state.progress = THREE.MathUtils.clamp(v, 0, 1); },
    notifyQuality(tier) { post_({ type: 'quality', tier, fps: Math.round(quality.fps()) }); },
  };
}
