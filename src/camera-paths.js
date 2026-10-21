import * as THREE from 'three';

// Eased spline camera motion. Every move is a Catmull-Rom path for both the
// eye and the look-at target, so floor-targeted fly-ins, exits, tours and
// scroll-scrubbed approaches are all continuous — no snapping.

export const ease = {
  smooth: t => t * t * (3 - 2 * t),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  linear: t => t,
};

const v3 = a => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(...a));

export function makePath(points, targets, { tension = 0.5, type = 'centripetal' } = {}) {
  const eye = new THREE.CatmullRomCurve3(points.map(v3), false, type, tension);
  const look = new THREE.CatmullRomCurve3((targets || points).map(v3), false, type, tension);
  eye.arcLengthDivisions = 400; look.arcLengthDivisions = 400;
  return { eye, look, length: eye.getLength() };
}

export function createFlight(camera, controls) {
  let active = null;
  const state = { busy: false };
  const tmp = new THREE.Vector3();

  function sample(path, t, outPos, outTarget) {
    const u = THREE.MathUtils.clamp(t, 0, 1);
    outPos.copy(path.eye.getPointAt(u));
    outTarget.copy(path.look.getPointAt(u));
  }
  function start(path, { duration = 2000, easing = ease.inOut, onComplete, onProgress, fovFrom, fovTo } = {}) {
    active = { path, start: performance.now(), duration, easing, onComplete, onProgress, fovFrom: fovFrom ?? camera.fov, fovTo: fovTo ?? fovFrom ?? camera.fov };
    state.busy = true;
    return active;
  }
  // Fly from the current camera to a view, arcing through a lifted midpoint.
  function flyTo(position, target, { duration = 2000, lift = 0.18, easing = ease.inOut, onComplete, fov } = {}) {
    const from = camera.position.clone(), fromT = controls.target.clone();
    const to = v3(position), toT = v3(target);
    const dist = from.distanceTo(to);
    if (dist < 0.05 && fromT.distanceTo(toT) < 0.05) { onComplete?.(); return null; }
    const mid = from.clone().lerp(to, 0.5); mid.y += dist * lift;
    const midT = fromT.clone().lerp(toT, 0.5);
    const path = makePath([from, mid, to], [fromT, midT, toT]);
    return start(path, { duration: Math.max(600, duration), easing, onComplete, fovFrom: camera.fov, fovTo: fov ?? camera.fov });
  }
  // Fly along explicit waypoints (world positions + targets), first point is the current camera.
  function flyThrough(points, targets, options = {}) {
    const path = makePath([camera.position.clone(), ...points], [controls.target.clone(), ...targets]);
    return start(path, options);
  }
  function scrub(path, t) {
    cancel();
    sample(path, t, camera.position, controls.target);
  }
  function cancel() { if (active) { active = null; state.busy = false; } }
  function update(now = performance.now()) {
    if (!active) return false;
    const a = active;
    const raw = Math.min((now - a.start) / a.duration, 1);
    const t = a.easing(raw);
    sample(a.path, t, camera.position, controls.target);
    if (a.fovFrom !== a.fovTo) { camera.fov = THREE.MathUtils.lerp(a.fovFrom, a.fovTo, t); camera.updateProjectionMatrix(); }
    a.onProgress?.(t, raw);
    if (raw >= 1) { active = null; state.busy = false; a.onComplete?.(); }
    return true;
  }
  return { flyTo, flyThrough, start, scrub, cancel, update, state, get active() { return active; }, sample };
}

// A pausable guided tour through a list of waypoints {position, target, duration, label}.
export function createTour(flight, camera, controls, waypoints, { onWaypoint, onEnd, loop = true, dwell = 1400 } = {}) {
  let index = -1, playing = false, timer = null, paused = false;
  function goto(i) {
    index = i; const w = waypoints[i]; if (!w) { stop(); onEnd?.(); return; }
    onWaypoint?.(w, i);
    flight.flyTo(w.position, w.target, { duration: (w.duration || 6) * 1000, easing: ease.inOut, lift: 0.02, onComplete: () => { if (!playing) return; timer = setTimeout(() => { if (!playing) return; next(); }, dwell); } });
  }
  function next() { const n = index + 1; if (n >= waypoints.length) { if (loop) goto(0); else { stop(); onEnd?.(); } } else goto(n); }
  function play() { if (playing) return; playing = true; paused = false; controls.autoRotate = false; if (index < 0 || index >= waypoints.length) goto(0); else next(); }
  function pause() { playing = false; paused = true; clearTimeout(timer); flight.cancel(); }
  function stop() { playing = false; paused = false; clearTimeout(timer); index = -1; }
  function toggle() { playing ? pause() : play(); }
  return { play, pause, stop, toggle, next, get playing() { return playing; }, get paused() { return paused; }, get index() { return index; }, waypoints };
}
