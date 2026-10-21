import * as THREE from 'three';
import { reducedMotion } from './interiors-kit.js';
import { interiorMaterials, loadInteriorTextures, interiorTextures } from './interiors-materials.js';
import { buildRooms } from './interiors-rooms.js';

export { loadInteriorTextures };

// Furnished, navigable interpretations of the presentation interiors (hotel
// room, gym, restaurant, conference suite) plus a coffee shop, lobby, a
// ground-floor shopfront and (B2) a serviced-apartment concept in Tower A. These are visual room studies, not recovered plans
// or surveyed interiors.
//
// API (unchanged fields first): { root, rooms, views, shells, show(name),
// updateCutaway(camera), anchors, update(dt, { evening, time }), setEvening(on),
// materials, textures }. Each views[name] carries title/position/target/
// approach/entry/floor (world space), tour[] and hotspots[] (world space) and
// people[] (room-local, y = floor, rotation = yaw with 0 facing the glazing).

export const anchors = {
  gym: [-32, 19.42, 41],
  restaurant: [25, 5.7, 43],
  lobby: [0, 1.13, 44],
  guestroom: [35, 49.36, 10],
  coffee: [-25, 5.7, 43],
  conference: [45, 5.7, -25],
  retail: [-38, 1.13, 44],
  apartment: [-35, 63.56, 10]
};

export function createInteriors() {
  const root = new THREE.Group(); root.name = 'Concept interior room studies'; root.visible = false;
  const rooms = {}, shells = [], anim = {}, M = interiorMaterials();
  const data = buildRooms({ root, rooms, shells, anim, M });
  loadInteriorTextures().catch(() => { /* PBR sets optional: flat fallbacks stay */ });

  const views = {};
  for (const [name, anchor] of Object.entries(anchors)) {
    const d = data[name], room = rooms[name]; if (!d || !room) continue;
    room.position.set(...anchor);
    const toWorld = (p) => [p[0] + anchor[0], p[1] + anchor[1], p[2] + anchor[2]];
    views[name] = {
      title: d.title,
      position: toWorld(d.view.position),
      target: toWorld(d.view.target),
      approach: [anchor[0] + 3, anchor[1] + 2.4, anchor[2] + 34],
      entry: [anchor[0] + 2, anchor[1] + 2, anchor[2] + 9],
      floor: d.floor,
      tour: d.tour.map(w => ({ position: toWorld(w.position), target: toWorld(w.target), duration: w.duration, label: w.label })),
      hotspots: d.hotspots.map(h => ({ position: toWorld(h.position), label: h.label, text: h.text })),
      people: d.people.map(p => { const o = { ...p }; if (p.path) o.path = p.path.map(q => [...q]); return o; })
    };
  }

  // ---- evening / animation state
  const warm = { pendant: [.9, 3.2], bulb: [2.4, 6.5], lampShade: [.6, 2.4], cove: [1.6, 2.6], downlight: [3.2, 3.8], logoGlow: [1.8, 2.8] };
  let eveningTarget = 0, eveningMix = 0, current = null;
  const beltSpeed = 1.6, crankSpeed = 7.5, fanSpeed = 1.4;
  function applyEvening(mix) {
    for (const [key, [day, night]] of Object.entries(warm)) M[key].emissiveIntensity = day + (night - day) * mix;
    M.pendant.emissive.setHex(mix > .5 ? 0xffb86a : 0xffc98a);
    for (const name in anim) for (const l of anim[name].lights) l.intensity = l.userData.base * (1 + mix * .9);
  }
  for (const name in anim) for (const l of anim[name].lights) l.userData.base = l.intensity;

  function show(name) {
    root.visible = !!name; current = name || null;
    for (const [key, g] of Object.entries(rooms)) g.visible = key === name;
  }

  function updateCutaway(camera) {
    if (!root.visible) return;
    for (const s of shells) {
      if (!s.room.visible) continue;
      const p = camera.position.clone().sub(s.room.position);
      s.mesh.visible = s.side === 'left' ? p.x > -s.w / 2 + .8 : s.side === 'right' ? p.x < s.w / 2 - .8 : s.side === 'back' ? p.z > -s.d / 2 + .8 : p.y < 3.05;
    }
  }

  function setEvening(on) { eveningTarget = on ? 1 : 0; if (reducedMotion) { eveningMix = eveningTarget; applyEvening(eveningMix); } }

  let flickerSeed = 0;
  function update(dt = 0.016, { evening, time } = {}) {
    if (evening !== undefined) eveningTarget = evening ? 1 : 0;
    dt = Math.min(Math.max(dt, 0), .1);
    if (eveningMix !== eveningTarget) {
      eveningMix = reducedMotion ? eveningTarget : THREE.MathUtils.clamp(eveningMix + Math.sign(eveningTarget - eveningMix) * dt, 0, 1);
      if (Math.abs(eveningMix - eveningTarget) < .01) eveningMix = eveningTarget;
      applyEvening(eveningMix);
    }
    if (!root.visible || !current || reducedMotion) return;
    const a = anim[current]; if (!a) return;
    const t = time ?? performance.now() / 1000;
    if (a.belts.length) { M.belt.map.offset.y = (M.belt.map.offset.y - dt * beltSpeed) % 1; }
    for (const { crank, pedals } of a.cranks) { crank.rotation.x += dt * crankSpeed; for (const p of pedals) p.rotation.x = -crank.rotation.x; }
    for (const fan of a.fans) fan.rotation.y += dt * fanSpeed;
    if (a.curtains.length) M.curtain.userData.uTime.value = t;
    for (const s of a.screens) { flickerSeed = (flickerSeed * 9301 + 49297) % 233280; s.material.emissiveIntensity = s.base * (1 + Math.sin(t * 7.3) * .012 + (flickerSeed / 233280 - .5) * .02); }
  }

  return { root, rooms, views, shells, show, updateCutaway, anchors, update, setEvening, materials: M, animated: anim, get textures() { return interiorTextures(); } };
}
