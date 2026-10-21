import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Construction-progress mode (B2). The finished architecture is revealed with
// horizontal clipping planes (structure, façade, fit-out) so towers rise floor
// by floor; unbuilt parts stay as a faint ghost wireframe; the leading edge of
// the current phase carries a subtle gold band. Early phases add their own
// geometry: hoarding and cabins, piling rig and piles, an excavation with
// retaining walls, two basement levels, the transfer slab, tower cranes,
// builder's hoists and a few workers. Weights follow PLAN.md §8.3 and are
// typical cost shares, not a programme — nothing here is a construction claim.

export const PHASES = [
  { id: 'site', label: 'Approvals & site setup', short: 'Site setup', weight: 3 },
  { id: 'piling', label: 'Piling & pile caps', short: 'Piling', weight: 10 },
  { id: 'excavation', label: 'Excavation & retaining walls', short: 'Excavation', weight: 10 },
  { id: 'basements', label: 'Basements B2 & B1', short: 'Basements', weight: 10 },
  { id: 'podium', label: 'Podium slabs & transfer slab', short: 'Podium', weight: 10 },
  { id: 'towers', label: 'Tower A & B structure, floor by floor', short: 'Towers', weight: 25 },
  { id: 'services', label: 'Services rough-in & lifts', short: 'Services', weight: 10 },
  { id: 'facade', label: 'Façade & balcony bands', short: 'Façade', weight: 8 },
  { id: 'interiors', label: 'Interiors & fit-out', short: 'Fit-out', weight: 9 },
  { id: 'external', label: 'External works, landscape, pools & handover', short: 'Landscape', weight: 5 },
];
{ let acc = 0; for (const p of PHASES) { p.start = acc; acc += p.weight; p.end = acc; } }

export function phaseAt(percent) {
  const p = THREE.MathUtils.clamp(percent, 0, 100);
  for (let i = 0; i < PHASES.length; i++) {
    const ph = PHASES[i];
    if (p < ph.end || i === PHASES.length - 1) return { index: i, phase: ph, t: THREE.MathUtils.clamp((p - ph.start) / ph.weight, 0, 1) };
  }
  return { index: 0, phase: PHASES[0], t: 0 };
}

const GHOSTED = new Set(['Honed limestone', 'Light slab edges', 'Warm terrace stone', 'Blue low-e glazing', 'Glazing variation']);
const STRUCTURE = new Set(['Honed limestone', 'Light slab edges', 'Warm terrace stone', 'Interior floor plates', 'Interior ceilings', 'Lift and service core', 'Promenade pavers']);
const FACADE = new Set(['Blue low-e glazing', 'Glazing variation', 'Dark mullions', 'Champagne bronze', 'Blue balcony glass']);
const INTERIOR = new Set(['Warm interiors', 'Architectural lighting', 'Linen curtains', 'Retail interior ochre', 'Retail interior sage', 'Retail interior teal', 'Retail signs', 'Pavilion entrance lettering', 'Pool mosaics', 'Turquoise pool basin']);
const INTERIOR_GLOW = { 'Warm interiors': 2.2, 'Architectural lighting': 1.8, 'Retail signs': 0.9, 'Retail interior ochre': 0.35 };

const GROUND = 0.9;            // top of the construction platform
const PIT_DEPTH = -8.5;        // two basement levels below the transfer slab
const PODIUM_TOP = 25.7;       // roof deck incl. kerb
const TOWER_TOP = 86.5;        // crown
const PODIUM_FLOOR = 4.572, TOWER_FLOOR = 3.55, TOWER_BASE = 24.36;
const HOARD = { x0: -105, x1: 105, z0: -112, z1: 90 };
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = v => THREE.MathUtils.clamp(v, 0, 1);
const range = (t, a, b) => clamp01((t - a) / (b - a));

// Quantise a continuous height to floors with a short rise between them.
function floorwise(h0, h1, floorH, t) {
  const floors = Math.max(1, Math.round((h1 - h0) / floorH)), fh = (h1 - h0) / floors;
  const f = t * floors, i = Math.floor(f), frac = f - i;
  return h0 + Math.min(floors, i + smooth(range(frac, 0.35, 1))) * fh;
}

class Batch {
  constructor() { this.map = new Map(); }
  add(geo, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    if (!this.map.has(m)) this.map.set(m, []);
    this.map.get(m).push(geo); return geo;
  }
  box(w, h, d, x, y, z, m, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, rx, rz); }
  cyl(r1, r2, h, x, y, z, m, seg = 10, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, 0, rx, rz); }
  beam(a, b, r, m, seg = 6) { const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b), d = bv.clone().sub(av), len = d.length(); const g = new THREE.CylinderGeometry(r, r, len, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const p = av.add(bv).multiplyScalar(.5); return this.add(g, m, p.x, p.y, p.z); }
  finish(group, { shadows = true, name = '' } = {}) {
    const meshes = [];
    for (const [m, gs] of this.map) { const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) continue; const mesh = new THREE.Mesh(merged, m); mesh.name = `${name}${m.name}`; mesh.castShadow = shadows; mesh.receiveShadow = true; group.add(mesh); meshes.push(mesh); }
    this.map.clear(); return meshes;
  }
}

function noiseTexture(size, base, spots, { lines = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  let s = 1234; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < size * 90; i++) { ctx.fillStyle = spots[i % spots.length]; ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < lines; i++) { ctx.strokeStyle = 'rgba(40,30,20,.18)'; ctx.lineWidth = 3 + rnd() * 3; ctx.beginPath(); const y = rnd() * size; ctx.moveTo(0, y); ctx.bezierCurveTo(size * .3, y + rnd() * 40 - 20, size * .6, y + rnd() * 40 - 20, size, y); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function hoardingTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#4f6b7c'; ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 16) { ctx.fillStyle = x % 32 ? '#587688' : '#466273'; ctx.fillRect(x, 0, 8, 256); }
  ctx.fillStyle = '#e7c990'; ctx.fillRect(0, 196, 512, 12);
  ctx.fillStyle = '#f4f1e8'; ctx.font = '600 30px Manrope, DM Sans, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LAKESIDE PAVILION', 256, 120);
  ctx.font = '500 16px DM Sans, sans-serif'; ctx.fillText('CONSTRUCTION SITE · AUTHORISED PERSONNEL ONLY', 256, 150);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function signTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const ctx = c.getContext('2d');
  ctx.fillStyle = '#173a43'; ctx.fillRect(0, 0, 1024, 384); ctx.fillStyle = '#e7c990'; ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = '#f7f4ec'; ctx.textAlign = 'center'; ctx.font = '600 64px Manrope, DM Sans, sans-serif'; ctx.fillText('LAKESIDE PAVILION', 512, 130);
  ctx.font = '400 34px DM Sans, sans-serif'; ctx.fillStyle = '#cfe0e3'; ctx.fillText('Twin-tower hotel, serviced apartments & lakeside retail', 512, 200);
  ctx.fillText('Purbachal, Dhaka · Concept visualisation of the build sequence', 512, 250);
  ctx.font = '500 28px DM Sans, sans-serif'; ctx.fillStyle = '#e7c990'; ctx.fillText('Hard hats and hi-vis beyond this point', 512, 320);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createProgress({ scene, model, renderer, post, reduced = false, lake = null, getPeopleGroup = () => null, traffic = null } = {}) {
  const state = { active: false, percent: 0, target: 0, playing: false, phaseIndex: -1, speed: 100 / 30, time: 0 };
  const listeners = new Set();
  const root = new THREE.Group(); root.name = 'Construction progress (not exported)'; root.userData.excludeFromExport = true; root.visible = false;
  let built = false;

  // --- clipping planes: "built" keeps y < h (normal down), "ghost" keeps y > h.
  const planes = {
    structure: new THREE.Plane(new THREE.Vector3(0, -1, 0), -60), facade: new THREE.Plane(new THREE.Vector3(0, -1, 0), -60), interior: new THREE.Plane(new THREE.Vector3(0, -1, 0), -60),
    ghostStructure: new THREE.Plane(new THREE.Vector3(0, 1, 0), 60), ghostFacade: new THREE.Plane(new THREE.Vector3(0, 1, 0), 60),
  };
  const sitePlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), HOARD.x0), new THREE.Plane(new THREE.Vector3(1, 0, 0), -HOARD.x1), new THREE.Plane(new THREE.Vector3(0, 0, -1), HOARD.z0), new THREE.Plane(new THREE.Vector3(0, 0, 1), -HOARD.z1)];
  const band = { structure: { front: { value: -60 }, gold: { value: 0 } }, facade: { front: { value: -60 }, gold: { value: 0 } }, interior: { front: { value: -60 }, gold: { value: 0 } } };
  const GOLD = 'vec3(0.906, 0.788, 0.565)';
  function addBand(material, cat) {
    if (!('emissive' in material)) return;
    const u = band[cat];
    material.onBeforeCompile = shader => {
      shader.uniforms.uFront = u.front; shader.uniforms.uGold = u.gold;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBuildY;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBuildY = (modelMatrix * vec4(transformed, 1.0)).y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFront; uniform float uGold; varying float vBuildY;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float d = uFront - vBuildY; float bandF = (1.0 - smoothstep(0.0, 1.6, d)) * step(-0.05, d); totalEmissiveRadiance += ${GOLD} * bandF * uGold; }`);
    };
    material.customProgramCacheKey = () => `b2-band-${cat}`;
  }
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x7fb6cc, wireframe: true, transparent: true, opacity: 0.075, depthWrite: false, clippingPlanes: [planes.ghostStructure] });
  const ghostFacadeMat = ghostMat.clone(); ghostFacadeMat.clippingPlanes = [planes.ghostFacade]; ghostFacadeMat.opacity = 0.045;
  const ghosts = new THREE.Group(); ghosts.name = 'Ghost wireframe of unbuilt architecture'; ghosts.userData.excludeFromExport = true; root.add(ghosts);

  const swaps = []; // { mesh, material, visible }
  const externals = []; const siteClones = []; const interiorClones = []; let coreClone = null;

  // --- materials for the temporary works
  const M = {
    earth: new THREE.MeshStandardMaterial({ name: 'Construction earth', color: 0xffffff, roughness: 1, map: noiseTexture(512, '#9c8664', ['#8a7453', '#ad9774', '#7d6a4f', '#b8a383'], { lines: 14 }) }),
    earthDark: new THREE.MeshStandardMaterial({ name: 'Excavated earth', color: 0xffffff, roughness: 1, map: noiseTexture(256, '#7a6448', ['#6a553b', '#8a7455', '#5e4c36', '#937d5f']) }),
    concrete: new THREE.MeshStandardMaterial({ name: 'Site concrete', color: 0xa8a49b, roughness: .92 }),
    concreteDark: new THREE.MeshStandardMaterial({ name: 'Basement concrete', color: 0x8d8a83, roughness: .95 }),
    rebar: new THREE.MeshStandardMaterial({ name: 'Reinforcement steel', color: 0x6b4a36, roughness: .7, metalness: .5 }),
    yellow: new THREE.MeshStandardMaterial({ name: 'Plant yellow', color: 0xe6b422, roughness: .55, metalness: .2 }),
    crane: new THREE.MeshStandardMaterial({ name: 'Crane steel', color: 0xf0c330, roughness: .5, metalness: .35 }),
    craneWhite: new THREE.MeshStandardMaterial({ name: 'Crane white', color: 0xe9e6dc, roughness: .5, metalness: .2 }),
    steel: new THREE.MeshStandardMaterial({ name: 'Galvanised steel', color: 0x9aa3a6, roughness: .45, metalness: .8 }),
    dark: new THREE.MeshStandardMaterial({ name: 'Plant dark', color: 0x2c3134, roughness: .7, metalness: .3 }),
    glassDark: new THREE.MeshStandardMaterial({ name: 'Cab glass', color: 0x27414b, roughness: .15, metalness: .5 }),
    cabin: new THREE.MeshStandardMaterial({ name: 'Site cabin', color: 0xf1f0ea, roughness: .6 }),
    cabinBlue: new THREE.MeshStandardMaterial({ name: 'Site cabin trim', color: 0x2e5f78, roughness: .6 }),
    hoarding: new THREE.MeshStandardMaterial({ name: 'Site hoarding', map: hoardingTexture(), roughness: .7, side: THREE.DoubleSide }),
    sign: new THREE.MeshStandardMaterial({ name: 'Site sign', map: signTexture(), roughness: .6 }),
    cable: new THREE.MeshStandardMaterial({ name: 'Crane cable', color: 0x3a3a3a, roughness: .6, metalness: .6 }),
    counterweight: new THREE.MeshStandardMaterial({ name: 'Counterweight', color: 0x7f7d78, roughness: .95 }),
    vest: new THREE.MeshStandardMaterial({ name: 'Hi-vis vest', color: 0xff7a1a, roughness: .9, emissive: 0xff5a00, emissiveIntensity: .15 }),
    helmet: new THREE.MeshStandardMaterial({ name: 'Hard hat', color: 0xf2c230, roughness: .4 }),
    workwear: new THREE.MeshStandardMaterial({ name: 'Workwear', color: 0x34435a, roughness: .95 }),
    skin: new THREE.MeshStandardMaterial({ name: 'Skin', color: 0x9b6a48, roughness: .8 }),
    hoistMesh: new THREE.MeshStandardMaterial({ name: 'Hoist cage', color: 0xf0c330, roughness: .5, metalness: .3, transparent: true, opacity: .85 }),
    gold: new THREE.MeshStandardMaterial({ name: 'Phase highlight', color: 0xe7c990, emissive: 0xe7c990, emissiveIntensity: .9, roughness: .5 }),
  };
  M.earth.map.repeat.set(26, 25); M.earthDark.map.repeat.set(16, 13);

  // --- geometry groups built lazily on first enter()
  const G = {};
  const dyn = { piles: null, caps: null, colsB2: null, colsB1: null, fence: null, posts: null, pitFloor: null, retaining: [], b2: null, b1: null, bwalls: [], transfer: null, cranes: [], hoists: [], workers: [], rig: null, excavators: [], cabins: null, stock: null, gate: null, sign: null, lifts: [], platform: null, pitWalls: null };
  let pileSpots = [];

  function buildAll() {
    if (built) return; built = true;
    // Platform with the pit opening, pit walls and a movable pit floor.
    const platform = new THREE.Shape(); platform.moveTo(HOARD.x0, -HOARD.z0); platform.lineTo(HOARD.x1, -HOARD.z0); platform.lineTo(HOARD.x1, -HOARD.z1); platform.lineTo(HOARD.x0, -HOARD.z1); platform.closePath();
    const PW = 136, PD = 112, BW = 130, BD = 106;
    const hole = new THREE.Path(); hole.moveTo(-PW / 2, -PD / 2); hole.lineTo(-PW / 2, PD / 2); hole.lineTo(PW / 2, PD / 2); hole.lineTo(PW / 2, -PD / 2); hole.closePath(); platform.holes.push(hole);
    const platGeo = new THREE.ExtrudeGeometry(platform, { depth: 1.3, bevelEnabled: false }); platGeo.rotateX(-Math.PI / 2); platGeo.translate(0, GROUND - 1.3, 0);
    // metre UVs for the earth texture
    { const pos = platGeo.attributes.position, uv = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 210; uv[i * 2 + 1] = pos.getZ(i) / 202; } platGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    dyn.platform = new THREE.Mesh(platGeo, M.earth); dyn.platform.name = 'Construction platform'; dyn.platform.receiveShadow = true; root.add(dyn.platform);
    // Battered pit walls (top outline PW×PD at GROUND, bottom BW×BD at PIT_DEPTH).
    const wallPos = [], wallUv = [], top = GROUND, bot = PIT_DEPTH - .2;
    const corners = (w, d, y) => [[-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2]];
    const T = corners(PW, PD, top), B = corners(BW, BD, bot);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const quad = [T[i], T[j], B[j], B[i]]; for (const k of [0, 2, 1, 0, 3, 2]) { wallPos.push(...quad[k]); wallUv.push((k === 1 || k === 2) ? 1 : 0, k >= 2 ? 1 : 0); } }
    const wallGeo = new THREE.BufferGeometry(); wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3)); wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2)); wallGeo.computeVertexNormals();
    dyn.pitWalls = new THREE.Mesh(wallGeo, M.earthDark); dyn.pitWalls.name = 'Excavation walls'; dyn.pitWalls.receiveShadow = true; root.add(dyn.pitWalls);
    dyn.pitFloor = new THREE.Mesh(new THREE.PlaneGeometry(BW + .4, BD + .4).rotateX(-Math.PI / 2), M.earthDark); dyn.pitFloor.name = 'Excavation floor'; dyn.pitFloor.receiveShadow = true; dyn.pitFloor.position.y = GROUND - .02; root.add(dyn.pitFloor);
    // Retaining (diaphragm) walls: anchored at ground, scaled downwards with the dig.
    for (const [w, d, x, z] of [[PW + 1.8, .9, 0, -PD / 2 - .45], [PW + 1.8, .9, 0, PD / 2 + .45], [.9, PD, -PW / 2 - .45, 0], [.9, PD, PW / 2 + .45, 0]]) {
      const g = new THREE.BoxGeometry(w, 1, d); g.translate(0, -.5, 0); const m = new THREE.Mesh(g, M.concrete); m.position.set(x, GROUND + .3, z); m.castShadow = m.receiveShadow = true; m.scale.y = .3; m.name = 'Retaining wall'; root.add(m); dyn.retaining.push(m);
    }
    // Piles and pile caps on an 8 m grid (also the basement column grid).
    pileSpots = [];
    for (let x = -60; x <= 60; x += 8) for (let z = -48; z <= 48; z += 8) pileSpots.push([x, z]);
    pileSpots.sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
    const pileGeo = new THREE.CylinderGeometry(.5, .5, 11.7, 10); pileGeo.translate(0, 5.85, 0);
    dyn.piles = new THREE.InstancedMesh(pileGeo, M.concrete, pileSpots.length); dyn.piles.castShadow = true; dyn.piles.receiveShadow = true; dyn.piles.name = 'Bored piles'; root.add(dyn.piles);
    const capGeo = new THREE.BoxGeometry(2.4, .9, 2.4); capGeo.translate(0, .45, 0);
    dyn.caps = new THREE.InstancedMesh(capGeo, M.concreteDark, pileSpots.length); dyn.caps.castShadow = true; dyn.caps.receiveShadow = true; dyn.caps.name = 'Pile caps'; root.add(dyn.caps);
    const colGeo = new THREE.BoxGeometry(.75, 1, .75); colGeo.translate(0, .5, 0);
    for (const key of ['colsB2', 'colsB1']) { dyn[key] = new THREE.InstancedMesh(colGeo, M.concreteDark, pileSpots.length); dyn[key].castShadow = true; dyn[key].receiveShadow = true; dyn[key].name = 'Basement columns'; root.add(dyn[key]); }
    const d = new THREE.Object3D();
        // Basement slabs, perimeter walls and the transfer slab.
    const slab = (w, h, dd, y, m) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return mesh; };
    dyn.b2 = slab(BW - 2, .5, BD - 2, PIT_DEPTH + .25, M.concreteDark); dyn.b2.name = 'Basement 2 slab';
    dyn.b1 = slab(BW - 2, .45, BD - 2, -4.1, M.concreteDark); dyn.b1.name = 'Basement 1 slab';
    for (const [w, dd, x, z] of [[BW - 1.2, .4, 0, -(BD - 1.6) / 2], [BW - 1.2, .4, 0, (BD - 1.6) / 2], [.4, BD - 2, -(BW - 1.6) / 2, 0], [.4, BD - 2, (BW - 1.6) / 2, 0]]) {
      const g = new THREE.BoxGeometry(w, 1, dd); g.translate(0, .5, 0); const m = new THREE.Mesh(g, M.concreteDark); m.position.set(x, PIT_DEPTH + .5, z); m.castShadow = m.receiveShadow = true; m.name = 'Basement wall'; root.add(m); dyn.bwalls.push(m);
    }
    dyn.transfer = slab(PW + 2, 1.25, PD + 2, GROUND - .625, M.concrete); dyn.transfer.name = 'Transfer slab';
    // Hoarding fence with posts and a gate at the arrival; cabins, stock and sign.
    buildHoarding(); buildSiteSetup();
    // Plant.
    dyn.rig = makePilingRig(); root.add(dyn.rig);
    for (const [x, z, a] of [[-44, -30, .7], [38, 26, -2.4]]) { const e = makeExcavator(); e.position.set(x, GROUND, z); e.rotation.y = a; root.add(e); dyn.excavators.push(e); }
    for (const [x, z, h, s] of [[-73, -4, 0, 1], [73, -14, 6, -1]]) { const c = makeCrane(); c.group.position.set(x, GROUND, z); c.extra = h; c.slew = s * .045; c.phase = s; root.add(c.group); dyn.cranes.push(c); }
    for (const s of [-1, 1]) { const h = makeHoist(); h.group.position.set(s * 54.6, GROUND, -9); h.group.rotation.y = s > 0 ? Math.PI : 0; root.add(h.group); dyn.hoists.push(h); }
    for (let i = 0; i < 10; i++) { const w = makeWorker(i); root.add(w.group); dyn.workers.push(w); }
  }

  function buildHoarding() {
    const perim = [[HOARD.x0, HOARD.z0, HOARD.x1, HOARD.z0], [HOARD.x1, HOARD.z0, HOARD.x1, HOARD.z1], [HOARD.x1, HOARD.z1, HOARD.x0, HOARD.z1], [HOARD.x0, HOARD.z1, HOARD.x0, HOARD.z0]];
    const spots = [];
    for (const [ax, az, bx, bz] of perim) { const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 3), ang = Math.atan2(bx - ax, bz - az); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (Math.abs(z - HOARD.z0) < .1 && Math.abs(x) < 9) continue; spots.push([x, z, ang + Math.PI / 2]); } }
    const panel = new THREE.BoxGeometry(2.98, 2.4, .06); panel.translate(0, 1.2, 0);
    dyn.fence = new THREE.InstancedMesh(panel, M.hoarding, spots.length); dyn.fence.name = 'Site hoarding'; dyn.fence.castShadow = true; dyn.fence.receiveShadow = true;
    const post = new THREE.BoxGeometry(.12, 2.7, .12); post.translate(0, 1.35, 0);
    dyn.posts = new THREE.InstancedMesh(post, M.steel, spots.length); dyn.posts.name = 'Hoarding posts'; dyn.posts.castShadow = true;
    const d = new THREE.Object3D();
    spots.forEach(([x, z, a], i) => { d.position.set(x, GROUND, z); d.rotation.set(0, a, 0); d.updateMatrix(); dyn.fence.setMatrixAt(i, d.matrix); d.position.x += Math.cos(a) * 1.5; d.position.z -= Math.sin(a) * 1.5; d.updateMatrix(); dyn.posts.setMatrixAt(i, d.matrix); });
    dyn.fence.instanceMatrix.needsUpdate = true; dyn.posts.instanceMatrix.needsUpdate = true; root.add(dyn.fence, dyn.posts);
    dyn.fenceTotal = spots.length;
    // Gate (two leaves swung open) and sign board beside it.
    const gate = new THREE.Group(); gate.name = 'Site gate'; const b = new Batch();
    for (const s of [-1, 1]) { b.box(.3, 3.2, .3, s * 9, GROUND + 1.6, HOARD.z0, M.steel); for (let i = 0; i < 5; i++) b.box(.05, 2.3, .05, s * (9 - .6 - i * 1.7), GROUND + 1.25, HOARD.z0 - 1.6 - i * .9, M.steel); b.box(7.6, .08, .08, s * 4.9, GROUND + 2.3, HOARD.z0 - 3.4, M.steel, s * .48); b.box(7.6, .08, .08, s * 4.9, GROUND + .2, HOARD.z0 - 3.4, M.steel, s * .48); }
    b.box(10, 3.75, .14, 16.5, GROUND + 3.6, HOARD.z0 + .25, M.sign); for (const x of [12.2, 20.8]) b.box(.2, 5.5, .2, x, GROUND + 2.75, HOARD.z0 + .3, M.steel);
    b.finish(gate, { name: 'Gate · ' }); root.add(gate); dyn.gate = gate;
  }
  function buildSiteSetup() {
    const g = new THREE.Group(); g.name = 'Site cabins and stock'; const b = new Batch();
    const cabin = (x, y, z, ry = 0) => { b.box(6, 2.6, 2.5, x, y + 1.3, z, M.cabin, ry); b.box(6.02, .35, 2.52, x, y + .2, z, M.cabinBlue, ry); b.box(6.02, .18, 2.52, x, y + 2.5, z, M.cabinBlue, ry); for (const dx of [-1.8, 0, 1.8]) b.box(1.1, .9, .06, x + dx * Math.cos(ry), y + 1.5, z - dx * Math.sin(ry) + 1.26 * Math.cos(ry), M.glassDark, ry); b.box(.9, 2.0, .05, x - 2.6 * Math.cos(ry), y + 1.05, z + 2.6 * Math.sin(ry) + 1.26 * Math.cos(ry), M.cabinBlue, ry); };
    for (let i = 0; i < 3; i++) cabin(-82, GROUND, -98 + i * 3.4);
    cabin(-82, GROUND + 2.6, -98); cabin(-82, GROUND + 2.6, -94.6);
    for (let i = 0; i < 8; i++) { b.box(1.2, .2, 3.2, -78.4 + i * .3, GROUND + 2.75 - i * .33, -92 - i * .35, M.steel); } // stair
    for (const z of [-104, -102.6, -101.2]) b.box(1.1, 2.3, 1.1, -74, GROUND + 1.15, z, M.cabinBlue); // welfare units
    b.cyl(1.4, 1.4, 2.6, -74, GROUND + 1.3 + 2.2, -108, M.cabin, 16); for (const s of [-1, 1]) b.box(.2, 2.2, .2, -74 + s * 1.1, GROUND + 1.1, -108, M.steel); // water tank on legs
    b.box(2.6, 1.6, 1.3, -69, GROUND + .8, -106, M.dark); b.cyl(.08, .08, 1.2, -68.2, GROUND + 2.2, -106.3, M.dark, 8); // generator
    // Stockpiles: rebar bundles, block stacks, formwork panels, a pile of excavated soil.
    for (let i = 0; i < 14; i++) b.cyl(.08, .08, 12, 70 + (i % 7) * .22, GROUND + .1 + Math.floor(i / 7) * .17, -96 + (i % 7) * .02, M.rebar, 6, Math.PI / 2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.box(1.2, .9, 1.0, 76 + j * 1.3, GROUND + .45 + i * .95, -92 + (i % 2) * .05, M.concrete);
    for (let i = 0; i < 6; i++) b.box(2.4, .12, 1.2, 84, GROUND + .06 + i * .13, -98 + i * .02, M.yellow);
    const mound = new THREE.SphereGeometry(7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); mound.scale(1.3, .38, 1); b.add(mound, M.earthDark, 86, GROUND - .1, -70);
    const mound2 = new THREE.SphereGeometry(5, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2); mound2.scale(1.1, .4, 1.4); b.add(mound2, M.earthDark, -88, GROUND - .1, 60);
    b.finish(g, { name: 'Site · ' }); root.add(g); dyn.cabins = g;
  }
  function lattice(b, h, size, m, { chord = .16, step = 2.2, bar = .05 } = {}) {
    const s = size / 2;
    for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) b.box(chord, h, chord, x, h / 2, z, m);
    for (let y = step; y < h; y += step) {
      for (const [a, c] of [[[-s, -s], [s, -s]], [[s, -s], [s, s]], [[s, s], [-s, s]], [[-s, s], [-s, -s]]]) {
        b.beam([a[0], y, a[1]], [c[0], y, c[1]], bar, m, 5);
        const flip = Math.round(y / step) % 2 ? 1 : 0;
        b.beam([a[0], y - step, a[1]], [c[0], y, c[1]], bar * .9, m, 5);
        if (flip) b.beam([c[0], y - step, c[1]], [a[0], y, a[1]], bar * .9, m, 5);
      }
    }
  }
  function makeCrane() {
    const group = new THREE.Group(); group.name = 'Tower crane';
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 40);
    const mastMat = M.crane.clone(); mastMat.clippingPlanes = [plane]; mastMat.clipShadows = true;
    const b = new Batch(); b.box(7, 1.4, 7, 0, .7, 0, M.concrete); for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) b.box(.5, 1.6, .5, x, 1.8, z, M.steel); b.finish(group, { name: 'Crane base · ' });
    const mb = new Batch(); lattice(mb, 125, 2.2, mastMat, { chord: .18, step: 2.4 }); mb.finish(group, { name: 'Crane mast · ' });
    const top = new THREE.Group(); top.name = 'Crane slewing unit'; group.add(top);
    const tb = new Batch();
    tb.cyl(1.5, 1.5, .5, 0, .25, 0, M.steel, 16); tb.box(2.4, 2.4, 2.4, 0, 1.7, 0, M.crane);
    tb.box(2.2, 2.2, 1.8, 2.6, 2.1, 1.9, M.craneWhite); tb.box(2.0, 1.2, .06, 2.6, 2.3, 2.82, M.glassDark); tb.box(.06, 1.2, 1.5, 3.72, 2.3, 1.9, M.glassDark);
    // A-frame
    tb.beam([-.9, 2.9, -.9], [0, 11, 0], .12, M.crane, 6); tb.beam([.9, 2.9, -.9], [0, 11, 0], .12, M.crane, 6); tb.beam([-.9, 2.9, .9], [0, 11, 0], .12, M.crane, 6); tb.beam([.9, 2.9, .9], [0, 11, 0], .12, M.crane, 6);
    // Jib (triangular lattice along +x) and counter-jib (-x)
    const J = 48, step = 2.4;
    for (const z of [-.75, .75]) tb.box(J, .14, .14, J / 2 + 1, 2.9, z, M.crane); tb.box(J, .14, .14, J / 2 + 1, 4.4, 0, M.crane);
    for (let x = 1; x < J + 1; x += step) { for (const z of [-.75, .75]) { tb.beam([x, 2.9, z], [x + step / 2, 4.4, 0], .05, M.crane, 5); tb.beam([x + step / 2, 4.4, 0], [x + step, 2.9, z], .05, M.crane, 5); } tb.beam([x, 2.9, -.75], [x + step, 2.9, .75], .045, M.crane, 5); }
    for (const z of [-1, 1]) tb.box(15, .14, .14, -7.5 - 1, 2.9, z, M.crane); for (let x = -1; x > -16; x -= 3) tb.beam([x, 2.9, -1], [x - 3, 2.9, 1], .05, M.crane, 5);
    tb.box(15, .06, 2.2, -8.5, 3.0, 0, M.steel);
    for (let i = 0; i < 4; i++) tb.box(1.0, 2.2, 2.4, -12.5 - i * 1.1, 1.8, 0, M.counterweight);
    tb.box(1.6, 1.4, 1.6, -3.5, 3.8, 0, M.dark); // hoist winch
    // tie bars
    tb.beam([0, 11, 0], [22, 4.4, 0], .04, M.cable, 5); tb.beam([0, 11, 0], [J - 2, 4.4, 0], .04, M.cable, 5); tb.beam([0, 11, 0], [-15.5, 3.0, 0], .04, M.cable, 5);
    tb.finish(top, { name: 'Crane top · ' });
    const trolley = new THREE.Group(); trolley.name = 'Trolley'; top.add(trolley);
    const trb = new Batch(); trb.box(1.6, .5, 2.0, 0, 2.5, 0, M.dark); trb.finish(trolley, { name: 'Trolley · ' });
    const cableGeo = new THREE.CylinderGeometry(.03, .03, 1, 5); cableGeo.translate(0, -.5, 0);
    const cable = new THREE.Mesh(cableGeo, M.cable); cable.position.y = 2.3; trolley.add(cable);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.2, .5), M.dark); hook.castShadow = true; trolley.add(hook);
    const load = new THREE.Mesh(new THREE.BoxGeometry(2.6, .9, 2.6), M.concreteDark); load.castShadow = true; trolley.add(load);
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { group, top, trolley, cable, hook, load, plane, top0: 0, extra: 0, slew: .04, phase: 0, height: 40 };
  }
  function makeHoist() {
    const group = new THREE.Group(); group.name = "Builder's hoist";
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 20);
    const mastMat = M.steel.clone(); mastMat.clippingPlanes = [plane]; mastMat.clipShadows = true;
    const b = new Batch(); lattice(b, 100, 1.1, mastMat, { chord: .1, step: 1.5, bar: .035 }); b.box(3, .4, 3, 0, .2, 1.9, M.concrete); b.finish(group, { name: 'Hoist mast · ' });
    const cage = new THREE.Group(); cage.name = 'Hoist cage'; group.add(cage);
    const cb = new Batch(); cb.box(3.0, .12, 3.0, 0, .06, 2.3, M.steel); cb.box(3.0, .12, 3.0, 0, 3.1, 2.3, M.steel); for (const [x, z] of [[-1.45, .85], [1.45, .85], [-1.45, 3.75], [1.45, 3.75]]) cb.box(.1, 3.1, .1, x, 1.55, z, M.steel); cb.box(2.9, 3.0, .03, 0, 1.6, 3.75, M.hoistMesh); for (const s of [-1, 1]) cb.box(.03, 3.0, 2.9, s * 1.45, 1.6, 2.3, M.hoistMesh); cb.finish(cage, { name: 'Cage · ' });
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { group, cage, plane, height: 20, offset: Math.random() * 10 };
  }
  function makeExcavator() {
    const g = new THREE.Group(); g.name = 'Excavator'; const b = new Batch();
    for (const s of [-1, 1]) b.box(4.4, 1.0, 1.0, 0, .5, s * 1.3, M.dark);
    b.box(3.2, 1.4, 2.6, -.2, 1.7, 0, M.yellow); b.box(1.5, 1.6, 1.3, -.4, 2.9, -.7, M.yellow); b.box(1.3, 1.0, .06, -.4, 3.1, -1.37, M.glassDark); b.box(.06, 1.0, 1.1, .36, 3.1, -.7, M.glassDark);
    b.box(1.6, 1.3, 2.4, -2.0, 1.9, 0, M.dark);
    b.beam([1.2, 2.2, .5], [5.2, 5.0, .5], .3, M.yellow, 8); b.beam([5.2, 5.0, .5], [7.6, 1.8, .5], .22, M.yellow, 8); b.box(1.2, 1.0, 1.4, 7.8, 1.3, .5, M.dark);
    b.finish(g, { name: 'Excavator · ' }); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
  }
  function makePilingRig() {
    const g = new THREE.Group(); g.name = 'Piling rig'; const b = new Batch();
    for (const s of [-1, 1]) b.box(5.5, 1.1, 1.1, 0, .55, s * 1.6, M.dark);
    b.box(4.0, 1.6, 3.0, -.5, 1.9, 0, M.yellow); b.box(1.5, 1.6, 1.2, .6, 3.3, -1.0, M.yellow); b.box(1.3, 1.0, .06, .6, 3.5, -1.62, M.glassDark);
    b.box(1.0, 24, 1.0, 2.6, 13.5, 0, M.yellow); b.box(.5, 24, .5, 3.4, 13.5, 0, M.steel); b.beam([-1.5, 2.7, 0], [2.6, 20, 0], .18, M.yellow, 6);
    b.finish(g, { name: 'Rig · ' });
    const auger = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 9, 10), M.dark); auger.position.set(3.4, 4.5, 0); auger.name = 'Auger'; auger.castShadow = true; g.add(auger);
    for (let i = 0; i < 9; i++) { const fl = new THREE.Mesh(new THREE.TorusGeometry(.62, .06, 5, 14), M.steel); fl.rotation.x = Math.PI / 2; fl.position.y = -4 + i; auger.add(fl); }
    g.userData.auger = auger; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
  }
  function makeWorker(i) {
    const group = new THREE.Group(); group.name = 'Construction worker'; const b = new Batch();
    b.add(new THREE.CapsuleGeometry(.17, .5, 4, 10), M.vest, 0, 1.08, 0);
    b.add(new THREE.CapsuleGeometry(.065, .5, 3, 8), M.workwear, -.11, .42, 0); b.add(new THREE.CapsuleGeometry(.065, .5, 3, 8), M.workwear, .11, .42, 0);
    b.add(new THREE.CapsuleGeometry(.055, .5, 3, 8), M.workwear, -.27, 1.05, .02, 0, 0, .18); b.add(new THREE.CapsuleGeometry(.055, .5, 3, 8), M.workwear, .27, 1.05, .02, 0, 0, -.18);
    b.add(new THREE.SphereGeometry(.105, 10, 8), M.skin, 0, 1.52, 0);
    const hat = new THREE.SphereGeometry(.13, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2); b.add(hat, M.helmet, 0, 1.55, 0); b.cyl(.17, .17, .025, 0, 1.56, .0, M.helmet, 12);
    b.box(.1, .1, .1, 0, .05, 0, M.dark); b.finish(group, { name: 'Worker · ' });
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { group, seed: i * 0.73 + .2, walk: i % 3 === 0, from: new THREE.Vector3(), to: new THREE.Vector3(), base: new THREE.Vector3(), yaw: i * 1.1 };
  }

  // ---------------------------------------------------------------------
  function categorize(mesh) {
    const name = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material)?.name || '';
    if (STRUCTURE.has(name)) return 'structure';
    if (FACADE.has(name)) return 'facade';
    if (INTERIOR.has(name)) return 'interior';
    return 'external';
  }
  function enter() {
    if (state.active) return; state.active = true;
    buildAll();
    renderer.localClippingEnabled = true;
    post?.suppressAO?.(true);
    swaps.length = 0; externals.length = 0; siteClones.length = 0; interiorClones.length = 0; coreClone = null;
    model.building.traverse(mesh => {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const cat = categorize(mesh);
      swaps.push({ mesh, material: mesh.material, visible: mesh.visible });
      if (cat === 'external') { externals.push(mesh); return; }
      const clone = mesh.material.clone(); clone.clippingPlanes = [planes[cat]]; clone.clipShadows = true; addBand(clone, cat); mesh.material = clone;
      if (cat === 'interior') { interiorClones.push(clone); if (INTERIOR_GLOW[clone.name] && 'emissiveIntensity' in clone) clone.emissiveIntensity = INTERIOR_GLOW[clone.name]; }
      if (clone.name === 'Lift and service core') coreClone = clone;
      if (GHOSTED.has(clone.name)) { const ghost = new THREE.Mesh(mesh.geometry, cat === 'structure' ? ghostMat : ghostFacadeMat); ghost.name = `Ghost · ${mesh.name}`; ghost.layers.set(1); ghost.renderOrder = 6; ghost.userData.excludeFromExport = true; ghosts.add(ghost); }
    });
    model.site.traverse(mesh => {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      swaps.push({ mesh, material: mesh.material, visible: mesh.visible });
      const clone = mesh.material.clone(); clone.clippingPlanes = sitePlanes; clone.clipIntersection = true; clone.clipShadows = true; mesh.material = clone; siteClones.push(clone);
    });
    hideLandscape(true);
    root.visible = true;
    apply(state.percent, true);
    for (const fn of listeners) fn(info());
  }
  function exit() {
    if (!state.active) return; state.active = false;
    for (const s of swaps) { if (s.mesh.material !== s.material) { s.mesh.material.dispose?.(); s.mesh.material = s.material; } s.mesh.visible = s.visible; }
    swaps.length = 0;
    ghosts.clear();
    hideLandscape(false);
    root.visible = false;
    renderer.localClippingEnabled = false;
    post?.suppressAO?.(false);
    for (const fn of listeners) fn(info());
  }
  const landscapeSaved = [];
  function hideLandscape(hide) {
    if (hide) {
      landscapeSaved.length = 0;
      for (const child of model.landscape.children) { if (traffic && child === traffic.root) continue; landscapeSaved.push([child, child.visible]); child.visible = false; }
      const people = getPeopleGroup(); if (people && !landscapeSaved.some(([c]) => c === people)) { landscapeSaved.push([people, people.visible]); people.visible = false; }
    } else { for (const [c, v] of landscapeSaved) c.visible = v; landscapeSaved.length = 0; }
  }
  function setLandscape(on) { for (const [c] of landscapeSaved) c.visible = on; }

  // ---------------------------------------------------------------------
  const dummy = new THREE.Object3D();
  function setCount(inst, n) { inst.count = Math.max(0, Math.min(inst.instanceMatrix.count, Math.round(n))); inst.visible = inst.count > 0; }
  function placeInstances(inst, y, h = 1) { pileSpots.forEach(([x, z], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h, 1); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); }); inst.instanceMatrix.needsUpdate = true; }

  let lastApplied = { idx: -1, t: -1 };
  function apply(percent, force = false) {
    const { index: idx, t } = phaseAt(percent);
    state.phaseIndex = idx;
    const P = (i) => idx > i ? 1 : idx === i ? t : 0;   // completion of phase i
    // --- heights
    const hS = idx < 4 ? -60 : idx === 4 ? (t < .12 ? -60 : floorwise(GROUND, PODIUM_TOP, PODIUM_FLOOR, range(t, .12, 1))) : idx === 5 ? floorwise(PODIUM_TOP, TOWER_TOP, TOWER_FLOOR, t) : 200;
    const hF = idx < 7 ? -60 : idx === 7 ? floorwise(GROUND, TOWER_TOP, TOWER_FLOOR, t) : 200;
    const hI = idx < 8 ? -60 : idx === 8 ? floorwise(GROUND, TOWER_TOP, TOWER_FLOOR, t) : 200;
    planes.structure.constant = hS; planes.facade.constant = hF; planes.interior.constant = hI;
    planes.ghostStructure.constant = -hS; planes.ghostFacade.constant = -hF;
    band.structure.front.value = hS; band.structure.gold.value = (idx === 4 || idx === 5) ? .9 : 0;
    band.facade.front.value = hF; band.facade.gold.value = idx === 7 ? .9 : 0;
    band.interior.front.value = hI; band.interior.gold.value = idx === 8 ? .6 : 0;
    const showGhost = idx < 8;
    ghosts.visible = showGhost; ghostMat.opacity = idx === 7 ? .035 : .075;
    if (coreClone) { const pulse = idx === 6 ? .35 + .25 * Math.sin(state.time * 2.2) : 0; coreClone.emissive.setHex(0xe7c990); coreClone.emissiveIntensity = pulse; }
    // --- site setup
    const pSite = P(0);
    setCount(dyn.fence, dyn.fenceTotal * range(pSite, 0, .5)); setCount(dyn.posts, dyn.fence.count);
    dyn.gate.visible = pSite > .5; dyn.cabins.visible = pSite > .35;
    // --- piling
    const pPile = P(1);
    setCount(dyn.piles, pileSpots.length * smooth(range(pPile, 0, .85)));
    setCount(dyn.caps, pileSpots.length * range(pPile, .62, 1));
    dyn.rig.visible = idx === 1; if (dyn.rig.visible) { const i = Math.min(pileSpots.length - 1, Math.floor(range(pPile, 0, .85) * pileSpots.length)); const [x, z] = pileSpots[i]; dyn.rig.position.set(x - 3.4, GROUND, z); }
    // --- excavation
    const pDig = P(2);
    const floorY = idx < 2 ? GROUND - .02 : THREE.MathUtils.lerp(GROUND - .02, PIT_DEPTH, smooth(pDig));
    dyn.pitFloor.position.y = floorY; dyn.pitFloor.visible = idx < 4 || (idx === 4 && t < .12);
    dyn.pitWalls.visible = dyn.pitFloor.visible && idx >= 2;
    for (const w of dyn.retaining) { w.scale.y = Math.max(.3, GROUND + .3 - floorY); w.visible = idx >= 2 && idx < 5; }
    placeInstances(dyn.caps, floorY); placeInstances(dyn.piles, -10.3, (floorY + .5 + 10.3) / 11.7);
    for (const e of dyn.excavators) { e.visible = idx === 2 || idx === 3 && t < .2; e.position.y = floorY; }
    // --- basements
    const pB = P(3);
    dyn.b2.visible = pB > .05; dyn.b2.scale.y = range(pB, .05, .18) || .001;
    setCount(dyn.colsB2, pileSpots.length * range(pB, .18, .4)); placeInstances(dyn.colsB2, PIT_DEPTH + .5, 3.35);
    dyn.b1.visible = pB > .42; dyn.b1.scale.y = range(pB, .42, .55) || .001;
    setCount(dyn.colsB1, pileSpots.length * range(pB, .55, .78)); placeInstances(dyn.colsB1, -3.88, 4.0);
    for (const w of dyn.bwalls) { w.visible = pB > .78; w.scale.y = Math.max(.01, (GROUND - .6 - (PIT_DEPTH + .5)) * range(pB, .78, 1)); }
    for (const k of ['b2', 'b1', 'colsB2', 'colsB1']) if (idx >= 5) dyn[k].visible = false;
    for (const w of dyn.bwalls) if (idx >= 5) w.visible = false;
    dyn.piles.visible = dyn.piles.count > 0 && idx < 5; dyn.caps.visible = dyn.caps.count > 0 && idx < 5;
    // --- podium / transfer slab
    const pPod = P(4);
    dyn.transfer.visible = pPod > 0 && idx < 9; dyn.transfer.scale.y = Math.max(.02, range(pPod, 0, .12));
    // --- cranes: present from the podium to the façade phases, top follows the structure.
    const craneOn = idx >= 4 && idx < 8 && !(idx === 4 && t < .08);
    for (const c of dyn.cranes) {
      c.group.visible = craneOn;
      const target = (idx === 4 ? Math.max(GROUND, hS) : idx >= 5 ? Math.max(hS, PODIUM_TOP) : PODIUM_TOP) + 22 + c.extra;
      c.height = target; c.plane.constant = target; c.top.position.y = target;
      c.load.visible = idx === 4 || idx === 5;
    }
    // --- hoists during services and façade, cages travelling; dismantled during fit-out.
    for (const h of dyn.hoists) { h.group.visible = idx === 6 || idx === 7 || (idx === 8 && t < .4); h.height = TOWER_TOP - 4; h.plane.constant = h.height; }
    // --- workers
    for (let i = 0; i < dyn.workers.length; i++) {
      const w = dyn.workers[i]; w.group.visible = idx < 9;
      const a = i / dyn.workers.length * Math.PI * 2;
      if (idx <= 1) w.base.set(-70 + (i % 5) * 7 + Math.sin(a) * 2, GROUND, -92 + Math.floor(i / 5) * 9 + Math.cos(a) * 2);
      else if (idx <= 3) w.base.set(Math.cos(a) * 34 + (i % 2) * 6, floorY, Math.sin(a) * 26);
      else if (idx === 4) w.base.set(Math.cos(a) * 40, Math.max(GROUND, hS) + .05, Math.sin(a) * 30);
      else if (idx === 5) { const s = i % 2 ? 1 : -1; w.base.set(s * 35 + Math.cos(a) * 9, hS + .05, -9 + Math.sin(a) * 14); }
      else w.base.set(Math.cos(a) * 44 + (i % 2) * 5, PODIUM_TOP + .05, Math.sin(a) * 30 + 10);
      if (idx === 3) w.base.y = pB > .55 ? -3.875 : PIT_DEPTH + .5;
    }
    // --- external works
    const pX = P(9);
    const siteOn = pX > .4;
    for (const c of siteClones) c.clippingPlanes = siteOn ? null : sitePlanes;
    dyn.platform.visible = !siteOn; dyn.pitWalls.visible = dyn.pitWalls.visible && !siteOn; dyn.pitFloor.visible = dyn.pitFloor.visible && !siteOn;
    if (pX > .3) { dyn.fence.visible = false; dyn.posts.visible = false; dyn.gate.visible = false; dyn.cabins.visible = false; }
    setLandscape(pX > .45);
    for (const m of externals) m.visible = pX > .5;
    const people = getPeopleGroup(); if (people) people.visible = pX > .7;
    lastApplied = { idx, t };
  }

  function info() { const { index, phase, t } = phaseAt(state.percent); return { active: state.active, percent: state.percent, target: state.target, playing: state.playing, index, phase, t }; }
  function set(percent, { immediate = false } = {}) {
    state.target = THREE.MathUtils.clamp(Number(percent) || 0, 0, 100); state.playing = false;
    if (immediate || reduced || !state.active) { state.percent = state.target; if (state.active) apply(state.percent, true); }
    for (const fn of listeners) fn(info());
  }
  function play() {
    if (reduced) { set(100, { immediate: true }); return; }
    if (state.percent >= 99.9) { state.percent = 0; state.target = 0; }
    state.playing = true; state.target = 100; for (const fn of listeners) fn(info());
  }
  function pause() { state.playing = false; state.target = state.percent; for (const fn of listeners) fn(info()); }

  function update(dt, camera) {
    if (!state.active) return;
    state.time += dt;
    if (state.playing) { state.percent = Math.min(100, state.percent + dt * state.speed); if (state.percent >= 100) { state.playing = false; state.target = 100; } apply(state.percent); for (const fn of listeners) fn(info()); }
    else if (Math.abs(state.target - state.percent) > 0.01) { state.percent += (state.target - state.percent) * Math.min(1, dt * 7); if (Math.abs(state.target - state.percent) < .02) state.percent = state.target; apply(state.percent); for (const fn of listeners) fn(info()); }
    else if (coreClone && state.phaseIndex === 6) apply(state.percent);
    const anim = reduced ? 0 : 1;
    for (const c of dyn.cranes) {
      if (!c.group.visible) continue;
      c.top.rotation.y += dt * c.slew * anim;
      const tr = 10 + (Math.sin(state.time * .11 + c.phase) * .5 + .5) * 32; c.trolley.position.x = tr;
      const structureTop = planes.structure.constant > 0 ? planes.structure.constant : GROUND;
      const loadY = c.load.visible ? THREE.MathUtils.clamp(structureTop + 5 + Math.sin(state.time * .23 + c.phase) * 3, GROUND + 4, c.height - 6) : c.height - 14;
      const drop = Math.max(1, c.height + 2.3 - loadY);
      c.cable.scale.y = drop; c.hook.position.y = 2.3 - drop; c.load.position.y = 2.3 - drop - 1.1;
    }
    for (const h of dyn.hoists) { if (!h.group.visible) continue; const y = (Math.sin(state.time * .18 + h.offset) * .5 + .5) * (h.height - 6); h.cage.position.y = reduced ? h.height * .5 : y; }
    if (dyn.rig.visible) dyn.rig.userData.auger.rotation.y += dt * 1.6 * anim;
    for (const w of dyn.workers) {
      if (!w.group.visible) continue;
      const p = w.group.position;
      if (w.walk && !reduced) { const s = Math.sin(state.time * .35 + w.seed); p.set(w.base.x + s * 5, w.base.y, w.base.z + Math.cos(state.time * .35 + w.seed) * 2); w.group.rotation.y = Math.atan2(Math.cos(state.time * .35 + w.seed) * 5, -Math.sin(state.time * .35 + w.seed) * 2); }
      else { p.copy(w.base); w.group.rotation.y = w.yaw + (reduced ? 0 : Math.sin(state.time * .6 + w.seed) * .15); }
      if (!reduced) p.y += Math.abs(Math.sin(state.time * 2.3 + w.seed)) * .02;
    }
  }

  scene.add(root);
  return {
    root, state, PHASES, phaseAt, enter, exit, set, play, pause, update, info,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get active() { return state.active; },
    get percent() { return state.percent; },
  };
}
