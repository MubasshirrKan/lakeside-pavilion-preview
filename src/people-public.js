import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Procedural, licence-clean, animated people for public hosting.
 * Every person is one SkinnedMesh (merged capsule / lathe-style tube geometry with
 * vertex colours) driven by a code-built 19-bone skeleton. Clothing reads as
 * Bangladeshi: salwar kameez with dupatta, saree with pallu, panjabi with
 * pajama, smart-casual shirt and trousers, children, gym wear, modest swimwear
 * and hotel staff uniforms. No external assets are used.
 */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bump = (x, n = 2) => { const c = Math.cos(x); return c > 0 ? c ** n : 0; };
// Flattened sine: more linear sweep so the stance foot slides less.
const tri = x => (Math.sin(x) - Math.sin(3 * x) / 9) * 0.9;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
/** Cyclic keyframe interpolation. keys: [[t0,v0],[t1,v1],...] with t in [0,1). */
function kf(t, keys) {
  t = ((t % 1) + 1) % 1;
  for (let i = 0; i < keys.length; i++) {
    const a = keys[i], b = keys[(i + 1) % keys.length];
    const tb = b[0] <= a[0] ? b[0] + 1 : b[0];
    const tt = t < a[0] ? t + 1 : t;
    if (tt >= a[0] && tt < tb) return lerp(a[1], b[1], smooth((tt - a[0]) / (tb - a[0])));
  }
  return keys[0][1];
}

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'lShoulder', 'lUpperArm', 'lForearm', 'lHand', 'rShoulder', 'rUpperArm', 'rForearm', 'rHand', 'lThigh', 'lShin', 'lFoot', 'rThigh', 'rShin', 'rFoot'];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lShoulder: 'chest', lUpperArm: 'lShoulder', lForearm: 'lUpperArm', lHand: 'lForearm', rShoulder: 'chest', rUpperArm: 'rShoulder', rForearm: 'rUpperArm', rHand: 'rForearm', lThigh: 'hips', lShin: 'lThigh', lFoot: 'lShin', rThigh: 'hips', rShin: 'rThigh', rFoot: 'rShin' };

// ---------------------------------------------------------------- palettes
const SKIN = ['#c9986a', '#bd8a5e', '#b07b52', '#a46c45', '#946039', '#86532f', '#75452a', '#6a3f27'];
const HAIR = ['#15100c', '#1a120d', '#241812', '#2d1b12', '#3a2518'];
const KAMEEZ = ['#1f6f6b', '#c98a2b', '#7a1f2e', '#2d7a4f', '#2b4c9b', '#c84f7a', '#e9dcc4', '#8b6bb1', '#b45a2c', '#3b6a8a', '#d9b23a', '#5c7f3b', '#d97b8f', '#3d3f7a'];
const SAREE = [['#8c1c2b', '#d8a63a'], ['#1f5f3a', '#d1b25a'], ['#1f3a8c', '#d9c27a'], ['#5a2a7a', '#c9a85a'], ['#efe6d6', '#b3242e'], ['#c99a2a', '#8c1c2b'], ['#c24b7f', '#e6d8a0'], ['#2a7f7a', '#e2c46a'], ['#2f2f6b', '#d8a63a']];
const PANJABI = ['#f3eee2', '#e8e0cc', '#c9d7e6', '#8a9aa6', '#6b7a4a', '#2d5a4a', '#7a2733', '#2b3f6b', '#d8b96a', '#f0e4c8'];
const SHIRT = ['#f4f2ec', '#cfdcea', '#9fb3c8', '#d9c9a8', '#2f5f6b', '#5c6e7c', '#e7d7cf', '#3f4e63', '#b9c7b2', '#f1e3b8'];
const TROUSER = ['#1f2533', '#2b2b2e', '#3a3a3f', '#6b5a44', '#4a3b30', '#2e3f55', '#8a7a63', '#1a1a1d'];
const PAJAMA = ['#f1ece0', '#e4ddd0', '#d8d2c4', '#efe8d8'];
const DUPATTA = ['#efe6c8', '#d9a3b6', '#8bc4c0', '#e2c15a', '#b7c8e6', '#c96a7a', '#f7f7f2', '#c9d99a', '#2a7f7a', '#8c1c2b'];
const SHOE = ['#1b1612', '#3a2a1e', '#5a3f2a', '#e8e4dc', '#2c2c30', '#7a5a3a'];
const GYM = ['#2c2c30', '#e63946', '#1d7ab8', '#3cb371', '#f4a261', '#6a4c93', '#f1f1f1', '#1f3a5c'];
const GYM_BOTTOM = ['#1f1f24', '#2b2d3a', '#3a3a44', '#1d2b45'];
const SWIM_M = ['#1b3a5c', '#2c2c30', '#1d7a6a', '#7a1f2e', '#2a4a8a'];
const SWIM_F = ['#1b2d4a', '#3a2a5a', '#2a5a5a', '#4a1f3a', '#1f3f3f'];
const CHILD_TOP = ['#f2c14e', '#e76f51', '#2a9d8f', '#8ecae6', '#ff8fab', '#90be6d', '#f8f3e6', '#577590'];

const _c = new THREE.Color();
function col(hex, rng, h = 0.015, s = 0.08, l = 0.06) {
  const c = new THREE.Color(hex);
  if (rng) c.offsetHSL((rng() - .5) * 2 * h, (rng() - .5) * 2 * s, (rng() - .5) * 2 * l);
  return c;
}

// ------------------------------------------------------------- description
/** Decide sex, measurements, garments and colours for a variant. */
function describe(variant, pose, seed) {
  const rng = mulberry32(seed);
  const d = { variant, rng, child: false, sex: 'f', hair: 'short', beard: false, cap: false, cover: null, dupatta: null, pallu: false, shoes: col(pick(rng, SHOE), rng) };
  d.skin = col(pick(rng, SKIN), rng, 0.01, 0.05, 0.04);
  d.hairColor = col(pick(rng, HAIR), rng, 0.01, 0.05, 0.03);
  const female = () => { d.sex = 'f'; d.height = 1.58 + rng() * 0.08; d.hair = pick(rng, ['bun', 'plait', 'plait', 'loose', 'bun']); };
  const male = () => { d.sex = 'm'; d.height = 1.66 + rng() * 0.16; d.hair = 'short'; d.beard = rng() < 0.35; };
  switch (variant) {
    case 'saree': {
      female();
      const [body, border] = pick(rng, SAREE);
      d.top = { type: 'blouse', color: col(rng() < .5 ? border : body, rng, .02, .1, .08), sleeve: 'short', hem: 'waist' };
      d.bottom = { type: 'saree', color: col(body, rng), border: col(border, rng), hem: 'ankle' };
      d.pallu = true; break;
    }
    case 'salwar': case 'hijab-salwar': {
      female();
      const k = col(pick(rng, KAMEEZ), rng);
      d.top = { type: 'kameez', color: k, sleeve: pick(rng, ['long', 'long', 'threeq']), hem: 'knee', flare: 1.25 };
      d.bottom = { type: 'salwar', color: rng() < .5 ? col(pick(rng, PAJAMA), rng) : k.clone().offsetHSL(0, -.1, -.12) };
      d.dupatta = col(pick(rng, DUPATTA), rng);
      if (variant === 'hijab-salwar') { d.cover = rng() < .5 ? d.dupatta.clone() : col(pick(rng, DUPATTA), rng); d.hair = 'none'; d.dupatta = rng() < .5 ? d.dupatta : null; }
      break;
    }
    case 'panjabi': {
      male();
      d.top = { type: 'panjabi', color: col(pick(rng, PANJABI), rng), sleeve: 'long', hem: 'knee', flare: 1.05 };
      d.bottom = { type: 'pajama', color: col(pick(rng, PAJAMA), rng) };
      d.cap = rng() < 0.3; if (d.cap) d.beard = rng() < .7; break;
    }
    case 'shirt': {
      if (rng() < 0.15) { female(); d.hair = pick(rng, ['bun', 'plait', 'loose']); } else male();
      d.top = { type: 'shirt', color: col(pick(rng, SHIRT), rng), sleeve: rng() < .65 ? 'long' : 'short', hem: 'hip' };
      d.bottom = { type: 'trousers', color: col(pick(rng, TROUSER), rng) };
      break;
    }
    case 'child': {
      d.child = true; d.sex = rng() < .5 ? 'f' : 'm'; d.height = 1.0 + rng() * 0.3;
      d.hair = d.sex === 'f' ? pick(rng, ['plait', 'bun', 'loose']) : 'short';
      if (d.sex === 'f' && rng() < .6) { d.top = { type: 'kameez', color: col(pick(rng, CHILD_TOP), rng), sleeve: 'short', hem: 'knee', flare: 1.4 }; d.bottom = { type: 'leggings', color: col(pick(rng, PAJAMA.concat(TROUSER)), rng) }; }
      else { d.top = { type: 'tshirt', color: col(pick(rng, CHILD_TOP), rng), sleeve: 'short', hem: 'hip' }; d.bottom = { type: rng() < .5 ? 'shorts' : 'trousers', color: col(pick(rng, TROUSER), rng) }; }
      d.shoes = col(pick(rng, ['#e8e4dc', '#1b1612', '#c84f3a', '#2b5fbf']), rng); break;
    }
    case 'gym': {
      if (rng() < 0.4) { female(); d.hair = 'bun'; if (rng() < .5) { d.cover = col(pick(rng, ['#2c2c30', '#3a3a44', '#5a3a6a']), rng); d.hair = 'none'; } } else male();
      const headscarf = !!d.cover;
      d.top = { type: 'tshirt', color: col(pick(rng, GYM), rng), sleeve: headscarf ? 'long' : 'short', hem: 'hip' };
      d.bottom = { type: 'track', color: col(pick(rng, GYM_BOTTOM), rng) };
      d.shoes = col(pick(rng, ['#f1f1f1', '#e63946', '#2c2c30', '#1d7ab8']), rng); break;
    }
    case 'swim': {
      if (rng() < 0.4) { female(); d.hair = 'none'; d.cover = col(pick(rng, SWIM_F), rng); d.top = { type: 'rash', color: d.cover.clone(), sleeve: 'long', hem: 'hip' }; d.bottom = { type: 'leggings', color: d.cover.clone() }; }
      else { male(); const c = col(pick(rng, SWIM_M), rng); d.top = rng() < .5 ? { type: 'rash', color: c.clone().offsetHSL(0, 0, .12), sleeve: 'short', hem: 'hip' } : { type: 'none', color: d.skin, sleeve: 'none', hem: 'hip' }; d.bottom = { type: 'shorts', color: c }; }
      d.shoes = null; break;
    }
    case 'staff': {
      const reception = pose === 'reception';
      if (rng() < (reception ? 0.6 : 0.3)) { female(); d.hair = 'bun'; if (rng() < .5) { d.cover = col('#1f3a5c', rng); d.hair = 'none'; } } else { male(); d.beard = rng() < .25; }
      if (reception) { d.top = { type: 'shirt', color: col('#23344f', rng, .01, .05, .05), sleeve: 'long', hem: 'hip', collar: col('#f4f2ec') }; d.dupatta = d.sex === 'f' ? col('#2a8c8a', rng) : null; }
      else { d.top = { type: 'shirt', color: col('#f6f4ee', rng, 0, .02, .03), sleeve: 'long', hem: 'hip', vest: col('#1a1a1d', rng, 0, .02, .03) }; }
      d.bottom = { type: 'trousers', color: col('#1a1a1d', rng, 0, .02, .03) };
      d.shoes = col('#1b1612'); break;
    }
    default: return describe('shirt', pose, seed);
  }
  if (d.hair === 'loose' && d.sex === 'm') d.hair = 'short';
  return d;
}

function autoVariant(pose, rng) {
  if (pose === 'run' || pose === 'cycle' || pose === 'lift') return 'gym';
  if (pose === 'swim') return 'swim';
  if (pose === 'waiter' || pose === 'reception') return 'staff';
  if (pose === 'lounge') return pick(rng, ['shirt', 'shirt', 'salwar', 'hijab-salwar', 'panjabi', 'swim']);
  const r = rng();
  if (r < .28) return 'salwar';
  if (r < .42) return 'saree';
  if (r < .55) return 'hijab-salwar';
  if (r < .68) return 'panjabi';
  if (r < .93) return 'shirt';
  return 'child';
}

// ------------------------------------------------------------ measurements
function measure(d) {
  const H = d.height, s = H / 1.70, f = d.sex === 'f';
  const headH = d.child ? 0.17 + (H - 1.0) * 0.1 : 0.222 + (H - 1.70) * 0.05;
  const neckLen = (d.child ? 0.05 : 0.075) * s;
  const ySh = H - headH - neckLen;
  const m = { H, s, f, headH, ySh, chin: H - headH, headC: H - headH * 0.5, headR: [headH * .37, headH * .5, headH * .43] };
  m.chestY = ySh - 0.16 * s; m.spineY = ySh - 0.30 * s; m.hipsY = ySh - 0.44 * s; m.hipJ = m.hipsY - 0.05 * s;
  m.shW = (f ? 0.37 : 0.42) * s * (d.child ? 0.9 : 1); m.shX = m.shW / 2;
  m.elbow = ySh - 0.30 * s; m.wrist = m.elbow - 0.26 * s; m.handL = 0.17 * s;
  m.hx = (f ? 0.095 : 0.09) * s; m.ankle = 0.08 * s; m.legLen = m.hipJ - m.ankle;
  m.thighL = m.legLen * 0.52; m.knee = m.hipJ - m.thighL; m.shinL = m.knee - m.ankle;
  m.ua = m.ySh - m.elbow; m.fa = m.elbow - m.wrist;
  // Torso radii (x half-width, z half-depth) at key heights.
  const w = f ? 1 : 1.1, heavy = 1 + (d.rng() - .5) * 0.12;
  m.torso = {
    crotch: [0.15 * s * heavy, 0.11 * s * heavy], hips: [(f ? 0.175 : 0.165) * s * heavy, 0.12 * s * heavy], waist: [(f ? 0.125 : 0.15) * s * heavy, (f ? 0.095 : 0.11) * s * heavy],
    chest: [(f ? 0.15 : 0.165) * s * w * heavy, (f ? 0.125 : 0.115) * s * heavy], shoulders: [(f ? 0.16 : 0.18) * s, 0.105 * s], top: [0.075 * s, 0.07 * s]
  };
  return m;
}

// ----------------------------------------------------- geometry generators
/**
 * Ring tube: rings = [{y, rx, rz, cx=0, cz=0}] along +y (then `matrix`), closed
 * caps optional. `color(pos, ring, seg, dir)` returns a THREE.Color; `weights(pos)`
 * returns up to 4 [boneIndex, weight] pairs.
 */
function tube(rings, seg, { capTop = false, capBottom = false, matrix = null, color, weights, center = null }) {
  const pos = [], idx = [], ringStart = [];
  const push = (x, y, z) => { pos.push(x, y, z); return pos.length / 3 - 1; };
  if (capBottom) { const r = rings[0]; var cb = push(r.cx || 0, r.y - (r.capOffset || 0), r.cz || 0); }
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i]; ringStart.push(pos.length / 3);
    for (let j = 0; j < seg; j++) { const a = TAU * j / seg; push((r.cx || 0) + r.rx * Math.sin(a), r.y, (r.cz || 0) + r.rz * Math.cos(a)); }
  }
  if (capTop) { const r = rings[rings.length - 1]; var ct = push(r.cx || 0, r.y + (r.capOffset || 0), r.cz || 0); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = ringStart[i] + j, b = ringStart[i] + (j + 1) % seg, c = ringStart[i + 1] + (j + 1) % seg, dd = ringStart[i + 1] + j;
    idx.push(a, dd, c, a, c, b);
  }
  if (capBottom) for (let j = 0; j < seg; j++) idx.push(cb, ringStart[0] + (j + 1) % seg, ringStart[0] + j);
  if (capTop) { const last = ringStart[rings.length - 1]; for (let j = 0; j < seg; j++) idx.push(ct, last + j, last + (j + 1) % seg); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (matrix) g.applyMatrix4(matrix);
  const cen = center || (() => { const c = new THREE.Vector3(); for (const r of rings) c.add(new THREE.Vector3(r.cx || 0, r.y, r.cz || 0)); c.divideScalar(rings.length); if (matrix) c.applyMatrix4(matrix); return c; })();
  orientOutward(g, cen);
  g.computeVertexNormals();
  finish(g, color, weights, cen);
  return g;
}
/** Insert a pair of near-coincident rings at height y so vertex colours change sharply there. */
function splitAt(rings, y, eps = 0.0012) {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1], lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y);
    if (y <= lo + eps * 2 || y >= hi - eps * 2) continue;
    const mk = yy => { const t = (yy - a.y) / (b.y - a.y); return { y: yy, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), cx: lerp(a.cx || 0, b.cx || 0, t), cz: lerp(a.cz || 0, b.cz || 0, t) }; };
    const first = a.y < b.y ? y - eps : y + eps, second = a.y < b.y ? y + eps : y - eps;
    rings.splice(i + 1, 0, mk(first), mk(second));
    return rings;
  }
  return rings;
}
/** Flip triangles whose face normal points toward `center` so winding is outward. */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Vector3();
function orientOutward(g, center) {
  const p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    _a.fromBufferAttribute(p, ix[i]); _b.fromBufferAttribute(p, ix[i + 1]); _d.fromBufferAttribute(p, ix[i + 2]);
    _n.subVectors(_b, _a).cross(_m.subVectors(_d, _a));
    _m.addVectors(_a, _b).add(_d).divideScalar(3).sub(center);
    if (_n.dot(_m) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
}
/** Add colour + skin attributes. */
function finish(g, color, weights, center) {
  const p = g.attributes.position, n = p.count;
  const cols = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const v = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); dir.subVectors(v, center);
    const c = typeof color === 'function' ? color(v, dir) : color;
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    let w = weights(v); if (!Array.isArray(w[0])) w = [w];
    let sum = 0; for (const [, ww] of w) sum += ww;
    for (let k = 0; k < 4; k++) { if (k < w.length) { si[i * 4 + k] = w[k][0]; sw[i * 4 + k] = w[k][1] / (sum || 1); } }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}
/** Ellipsoid via latitude rings. */
function ellipsoid(c, r, seg, rows, opts) {
  const rings = [];
  for (let i = 1; i < rows; i++) { const th = Math.PI * i / rows; rings.push({ y: c.y - r[1] * Math.cos(th), rx: r[0] * Math.sin(th), rz: r[2] * Math.sin(th), cx: c.x, cz: c.z }); }
  rings[0].capOffset = r[1] - r[1] * Math.cos(Math.PI / rows); rings[rings.length - 1].capOffset = rings[0].capOffset;
  return tube(rings, seg, { capTop: true, capBottom: true, center: new THREE.Vector3(c.x, c.y, c.z), ...opts });
}
/** Hair cap: ellipsoid shell whose lower edge follows a hairline ny = edge(phi), phi = 0 at the face. */
function hairCap(c, R, edge, segs, rows, color, weights) {
  const pos = [], idx = [];
  pos.push(c.x, c.y + R[1], c.z);
  for (let i = 1; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j < segs; j++) {
      const phi = TAU * j / segs, ny = lerp(1, edge(phi), Math.pow(t, 0.85)), sn = Math.sqrt(Math.max(0, 1 - ny * ny));
      pos.push(c.x + R[0] * sn * Math.sin(phi), c.y + R[1] * ny, c.z + R[2] * sn * Math.cos(phi));
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + j, 1 + (j + 1) % segs);
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < segs; j++) { const a = 1 + i * segs + j, b = 1 + i * segs + (j + 1) % segs, c2 = b + segs, dd = a + segs; idx.push(a, dd, c2, a, c2, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const cen = new THREE.Vector3(c.x, c.y, c.z); orientOutward(g, cen); g.computeVertexNormals(); finish(g, color, weights, cen);
  return g;
}
/**
 * Draped strip (dupatta / pallu): centre polyline with lateral direction and
 * outward normal per point. Double-sided winding is avoided by orienting with
 * the given outward vectors.
 */
function strip(points, width, { color, weights, subdiv = 2 }) {
  // points: [{p:Vector3, side:Vector3 (unit lateral), out:Vector3 (unit outward)}]
  const curve = new THREE.CatmullRomCurve3(points.map(q => q.p), false, 'catmullrom', 0.5);
  const n = (points.length - 1) * subdiv + 1, pos = [], idx = [], outs = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), fi = t * (points.length - 1), k = Math.min(points.length - 2, Math.floor(fi)), ft = fi - k;
    const P = curve.getPoint(t), side = points[k].side.clone().lerp(points[k + 1].side, ft).normalize(), out = points[k].out.clone().lerp(points[k + 1].out, ft).normalize();
    const w = typeof width === 'function' ? width(t) : width;
    pos.push(P.x - side.x * w / 2, P.y - side.y * w / 2, P.z - side.z * w / 2, P.x + side.x * w / 2, P.y + side.y * w / 2, P.z + side.z * w / 2);
    outs.push(out, out);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // Orient each triangle with its local outward vector.
  const p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    _a.fromBufferAttribute(p, ix[i]); _b.fromBufferAttribute(p, ix[i + 1]); _d.fromBufferAttribute(p, ix[i + 2]);
    _n.subVectors(_b, _a).cross(_m.subVectors(_d, _a));
    if (_n.dot(outs[ix[i]]) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  g.computeVertexNormals();
  finish(g, (v, dir) => typeof color === 'function' ? color(v) : color, weights, new THREE.Vector3());
  return g;
}

// ------------------------------------------------------------- body build
function buildBody(d) {
  const m = measure(d), rng = d.rng, parts = [];
  const skin = d.skin, S = m.s;
  const SEG = d.child ? 12 : 16, LSEG = 12, ASEG = 10;

  // ---- skin weight helpers (bind pose, world coords)
  const split = x => smooth((x + m.hx) / (2 * m.hx)); // 0 = left thigh, 1 = right thigh
  const torsoW = v => {
    const y = v.y;
    if (y >= m.chestY) return [[BI.chest, 1]];
    if (y >= m.spineY) { const t = smooth((y - m.spineY) / (m.chestY - m.spineY)); return [[BI.spine, 1 - t], [BI.chest, t]]; }
    if (y >= m.hipsY) { const t = smooth((y - m.hipsY) / (m.spineY - m.hipsY)); return [[BI.hips, 1 - t], [BI.spine, t]]; }
    // Skirt / tunic region: follow the legs progressively so hems don't get pierced.
    let wl = clamp((m.hipJ + 0.02 - y) / (m.hipJ - m.knee), 0, 1) * 0.78, f = split(v.x);
    const shin = clamp((m.knee - y) / (m.knee - m.ankle), 0, 1) * 0.6;
    return [[BI.hips, 1 - wl], [BI.lThigh, wl * (1 - f) * (1 - shin)], [BI.rThigh, wl * f * (1 - shin)], [shin > 0 ? (f > .5 ? BI.rShin : BI.lShin) : BI.hips, wl * shin]];
  };
  const legW = side => v => {
    const T = BI[side + 'Thigh'], Sh = BI[side + 'Shin'], F = BI[side + 'Foot'], y = v.y;
    if (y > m.hipJ - 0.01) return [[T, 0.75], [BI.hips, 0.25]];
    if (y > m.knee + 0.05) return [[T, 1]];
    if (y > m.knee - 0.05) { const t = smooth((m.knee + 0.05 - y) / 0.10); return [[T, 1 - t], [Sh, t]]; }
    if (y > m.ankle + 0.04) return [[Sh, 1]];
    return [[Sh, 0.5], [F, 0.5]];
  };
  const armW = side => v => {
    const U = BI[side + 'UpperArm'], Fa = BI[side + 'Forearm'], Hd = BI[side + 'Hand'], y = v.y;
    if (y > m.ySh - 0.03) return [[U, 0.55], [BI.chest, 0.45]];
    if (y > m.elbow + 0.04) return [[U, 1]];
    if (y > m.elbow - 0.04) { const t = smooth((m.elbow + 0.04 - y) / 0.08); return [[U, 1 - t], [Fa, t]]; }
    if (y > m.wrist + 0.03) return [[Fa, 1]];
    return [[Fa, 0.5], [Hd, 0.5]];
  };
  const one = b => () => [[b, 1]];

  // ---- head (hair / beard / cap by vertex colour)
  const beardColor = d.hairColor.clone().lerp(skin, 0.3), eyeColor = skin.clone().multiplyScalar(0.78);
  const headColor = (v, dir) => {
    const nx = dir.x / m.headR[0], ny = dir.y / m.headR[1], nz = dir.z / m.headR[2];
    if (d.beard && ((ny < -0.5 && nz > -0.25) || (Math.abs(nx) > 0.6 && ny < -0.2 && nz > -0.3 && nz < 0.6))) return beardColor;
    if (nz > 0.6 && Math.abs(nx) > 0.25 && Math.abs(nx) < 0.55 && ny > -0.05 && ny < 0.2) return eyeColor;
    return skin;
  };
  const headC = new THREE.Vector3(0, m.headC, 0.01);
  parts.push(ellipsoid(headC, m.headR, d.child ? 12 : 14, d.child ? 8 : 10, { color: headColor, weights: one(BI.head) }));
  if (d.hair !== 'none') {
    const back = d.hair === 'loose' ? -0.95 : -0.28, front = d.child ? 0.45 : 0.5, dip = d.hair === 'loose' ? 0.08 : 0.12;
    const edge = phi => { const f = (1 + Math.cos(phi)) / 2; return lerp(back, front, f) - dip * Math.sin(phi) ** 2; };
    const HR = m.headR.map(r => r * 1.06 + 0.003);
    parts.push(hairCap(headC, HR, edge, 14, 4, d.hairColor, one(BI.head)));
  }
  if (d.cap) parts.push(hairCap(headC, m.headR.map(r => r * 1.1 + 0.006), () => 0.58, 14, 2, col('#f4f1e8'), one(BI.head)));
  if (d.hair === 'bun') parts.push(ellipsoid(new THREE.Vector3(0, m.headC + 0.02, -m.headR[2] - 0.015), [0.04 * S, 0.035 * S, 0.035 * S], 8, 5, { color: d.hairColor, weights: one(BI.head) }));
  if (d.hair === 'plait') parts.push(tube([{ y: m.chestY + 0.02 * S, rx: 0.016, rz: 0.016, cz: -0.07 }, { y: m.ySh + 0.02, rx: 0.024, rz: 0.024, cz: -0.085 }, { y: m.headC - 0.04, rx: 0.028, rz: 0.028, cz: -m.headR[2] - 0.005 }], 8, { capBottom: true, color: d.hairColor, weights: v => v.y > m.ySh ? [[BI.head, 0.8], [BI.neck, 0.2]] : [[BI.chest, 0.7], [BI.head, 0.3]] }));
  if (d.hair === 'loose') parts.push(tube([{ y: m.chestY + 0.04, rx: 0.075 * S, rz: 0.03, cz: -0.075 }, { y: m.ySh, rx: 0.085 * S, rz: 0.045, cz: -0.06 }, { y: m.headC - 0.03, rx: 0.07, rz: 0.03, cz: -m.headR[2] + 0.01 }], 10, { capBottom: true, color: d.hairColor, weights: v => v.y > m.ySh ? [[BI.head, 0.9], [BI.neck, 0.1]] : [[BI.chest, 0.6], [BI.head, 0.4]] }));
  // Head cover (hijab / swim hood): crown cap + back band + drape over the shoulders.
  if (d.cover) {
    const R = m.headR.map(r => r + 0.014), cc = headC;
    const coverW = v => v.y > m.chin - 0.02 ? [[BI.head, 1]] : v.y > m.ySh ? [[BI.neck, 0.6], [BI.head, 0.4]] : [[BI.chest, 1]];
    // Crown and back: ellipsoid rings but front cut by colour trick is impossible, so build rings and delete the face sector via phi range.
    const rings = [], rows = 8, segs = 14, pos = [], idx = [];
    // Face oval stays open: rows below the crown skip a sector around +z that widens toward the chin.
    for (let i = 1; i <= rows; i++) { const th = Math.PI * (0.05 + 0.62 * (i - 1) / (rows - 1)); rings.push({ y: cc.y + R[1] * Math.cos(th), s: Math.sin(th), open: 0.44 * Math.PI * smooth((th - 0.28 * Math.PI) / (0.12 * Math.PI)) }); }
    for (let i = 0; i < rows; i++) for (let j = 0; j <= segs; j++) { const r = rings[i], a = r.open + (TAU - 2 * r.open) * j / segs; pos.push(cc.x + R[0] * r.s * Math.sin(a), r.y, cc.z + R[2] * r.s * Math.cos(a)); }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + 1, c2 = a + segs + 2, dd = a + segs + 1; idx.push(a, dd, c2, a, c2, b); }
    // Top cap fan
    const top = pos.length / 3; pos.push(cc.x, cc.y + R[1] + 0.002, cc.z);
    for (let j = 0; j < segs; j++) idx.push(top, j, j + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    orientOutward(g, cc.clone()); g.computeVertexNormals(); finish(g, d.cover, coverW, cc.clone());
    parts.push(g);
    // Drape: open cone from the jaw down over the shoulders.
    parts.push(tube([{ y: m.ySh - 0.09, rx: m.torso.shoulders[0] * 0.95, rz: m.torso.shoulders[1] + 0.03, cz: -0.01 }, { y: m.ySh + 0.005, rx: m.torso.top[0] + 0.045, rz: m.torso.top[1] + 0.04 }, { y: m.chin - 0.015, rx: m.headR[0] * 0.95, rz: m.headR[2] * 0.75, cz: -0.02 }], segs, { color: d.cover, weights: coverW }));
  }
  // ---- neck
  parts.push(tube([{ y: m.ySh - 0.01, rx: 0.055 * S, rz: 0.052 * S }, { y: m.chin + 0.005, rx: 0.05 * S, rz: 0.048 * S }], 12, { color: skin, weights: v => v.y > m.chin - 0.02 ? [[BI.neck, 0.5], [BI.head, 0.5]] : [[BI.neck, 1]] }));

  // ---- torso + top garment
  const T = m.torso, top = d.top, loose = top.type === 'none' ? 0 : top.type === 'kameez' || top.type === 'panjabi' ? 0.018 : 0.012;
  const hemY = { waist: m.spineY - 0.02, hip: m.hipJ - 0.05, knee: m.knee + (top.type === 'panjabi' ? 0.0 : 0.02), thigh: m.knee + 0.15 }[top.hem] ?? m.hipJ - 0.05;
  const flare = top.flare || 1;
  const rings = [{ y: hemY, rx: 0, rz: 0 }];
  if (top.hem === 'knee') { rings[0].rx = T.hips[0] * flare + loose; rings[0].rz = T.hips[1] * (1 + (flare - 1) * 0.9) + loose; rings.push({ y: lerp(hemY, m.hipJ, 0.5), rx: T.hips[0] * (1 + (flare - 1) * 0.5) + loose, rz: T.hips[1] * (1 + (flare - 1) * 0.5) + loose }); rings.push({ y: m.hipJ, rx: T.hips[0] + loose, rz: T.hips[1] + loose }); }
  else if (top.hem === 'waist') { rings[0].rx = T.waist[0] + loose; rings[0].rz = T.waist[1] + loose; }
  else { rings[0].rx = T.crotch[0] + loose; rings[0].rz = T.crotch[1] + loose; rings.push({ y: m.hipsY - 0.02, rx: T.hips[0] + loose, rz: T.hips[1] + loose }); }
  rings.push({ y: m.spineY, rx: T.waist[0] + loose, rz: T.waist[1] + loose });
  rings.push({ y: m.chestY - 0.02, rx: T.chest[0] + loose, rz: T.chest[1] + loose, cz: 0.01 });
  rings.push({ y: m.ySh - 0.045, rx: T.shoulders[0] + loose * 0.5, rz: T.shoulders[1] + loose, cz: -0.005 });
  rings.push({ y: m.ySh + 0.005, rx: T.shoulders[0] * 0.78, rz: T.shoulders[1] * 0.92, cz: -0.005 });
  rings.push({ y: m.ySh + 0.035, rx: T.top[0], rz: T.top[1] });
  const topColor = v => {
    if (top.type === 'none') return skin;
    if (top.collar && v.y > m.ySh + 0.02) return top.collar;
    if (top.vest && v.y < m.ySh - 0.06 && !(v.z > 0 && Math.abs(v.x) < 0.03 && v.y > m.spineY)) return top.vest;
    if (top.type === 'blouse' && v.y > m.ySh - 0.02 && v.z > 0.02 && Math.abs(v.x) < 0.05) return skin; // neckline
    if (top.type === 'kameez' && v.y > m.ySh - 0.03 && v.z > 0.03 && Math.abs(v.x) < 0.045) return skin;
    if (top.type === 'shirt' && v.y > m.ySh - 0.02 && v.z > 0.03 && Math.abs(v.x) < 0.035) return skin;
    if (top.type === 'panjabi' && v.y > m.ySh - 0.05 && v.z > 0.03 && Math.abs(v.x) < 0.03) return top.color.clone().multiplyScalar(0.8); // placket
    if (top.type === 'kameez' && v.z > 0.03 && Math.abs(v.x) < 0.028 && v.y > m.spineY - 0.1 && v.y < m.ySh - 0.03) return top.color.clone().offsetHSL(0.03, 0.1, 0.12); // front embroidery band
    return top.color;
  };
  if (top.vest) splitAt(rings, m.ySh - 0.06);
  parts.push(tube(rings, SEG, { capBottom: top.hem === 'hip', color: topColor, weights: torsoW }));
  // ---- bottom garment / legs
  const bottom = d.bottom;
  if (bottom.type === 'saree') {
    const bodyC = bottom.color, border = bottom.border;
    const sr = [{ y: m.ankle - 0.02, rx: 0.19 * S, rz: 0.17 * S, cz: 0.005 }, { y: m.knee, rx: 0.165 * S, rz: 0.15 * S, cz: 0.005 }, { y: m.hipJ, rx: T.hips[0] + 0.02, rz: T.hips[1] + 0.025 }, { y: m.hipsY + 0.01, rx: T.hips[0] + 0.012, rz: T.hips[1] + 0.015 }, { y: m.spineY + 0.012, rx: T.waist[0] + 0.012, rz: T.waist[1] + 0.012 }];
    splitAt(sr, m.ankle + 0.07);
    parts.push(tube(sr, SEG, {
      capBottom: false, weights: torsoW, color: (v, dir) => {
        if (v.y < m.ankle + 0.07) return border;
        // Pleats: alternating value stripes on the front sector.
        const a = Math.atan2(dir.x, dir.z); if (Math.abs(a) < 0.55 && v.y < m.hipJ) return bodyC.clone().multiplyScalar(Math.round(a / 0.14) % 2 === 0 ? 0.86 : 1);
        return bodyC;
      }
    }));
  } else {
    const style = bottom.type, legs = ['l', 'r'];
    const w = { trousers: [0.085, 0.072, 0.06, 0.055, 0.058], track: [0.087, 0.075, 0.062, 0.058, 0.06], salwar: [0.11, 0.1, 0.085, 0.065, 0.045], pajama: [0.105, 0.095, 0.082, 0.072, 0.068], leggings: [0.082, 0.07, 0.056, 0.048, 0.042], shorts: [0.088, 0.075, 0.056, 0.048, 0.042], none: [0.082, 0.07, 0.056, 0.048, 0.042] }[style] || [0.085, 0.072, 0.06, 0.055, 0.058];
    const ys = [m.hipJ + 0.02, lerp(m.hipJ, m.knee, 0.5), m.knee, lerp(m.knee, m.ankle, 0.5), m.ankle - 0.01];
    const clothTo = style === 'shorts' ? m.knee + 0.05 : style === 'none' ? Infinity : -Infinity;
    for (const side of legs) {
      const sx = side === 'l' ? -m.hx : m.hx;
      const lr = ys.map((y, i) => ({ y, rx: w[i] * S, rz: w[i] * S * (i === 0 ? 1.1 : 1), cx: sx, cz: i === 2 ? -0.005 : 0 }));
      if (isFinite(clothTo)) splitAt(lr, clothTo);
      parts.push(tube(lr, LSEG, { color: v => v.y > clothTo ? skin : bottom.color, weights: legW(side) }));
    }
  }
  // ---- feet (shoes or bare/sandal)
  for (const side of ['l', 'r']) {
    const sx = side === 'l' ? -m.hx : m.hx, foot = BI[side + 'Foot'];
    const shoeC = d.shoes || skin;
    parts.push(ellipsoid(new THREE.Vector3(sx, m.ankle * 0.55, 0.055 * S), [0.048 * S, m.ankle * 0.56, 0.125 * S], 10, 5, { color: v => (!d.shoes || (d.sex === 'f' && bottom.type === 'saree' && v.y > m.ankle * 0.6)) ? skin : shoeC, weights: one(foot) }));
  }
  // ---- arms + sleeves + hands
  const sleeveEnd = { long: m.wrist + 0.02, threeq: m.elbow - 0.09, short: m.elbow + 0.12, none: Infinity }[top.sleeve] ?? m.wrist;
  for (const side of ['l', 'r']) {
    const sx = side === 'l' ? -m.shX : m.shX, hand = BI[side + 'Hand'];
    const ar = [{ y: m.wrist, rx: 0.03, rz: 0.03 }, { y: lerp(m.wrist, m.elbow, 0.5), rx: 0.036, rz: 0.036 }, { y: m.elbow, rx: 0.04, rz: 0.042 }, { y: lerp(m.elbow, m.ySh, 0.5), rx: 0.046, rz: 0.048 }, { y: m.ySh - 0.012, rx: 0.05, rz: 0.052 }, { y: m.ySh + 0.012, rx: 0.028, rz: 0.03, capOffset: 0.012 }];
    const slv = top.type === 'none' ? 0 : 0.009, cloth = y => top.type !== 'none' && y >= sleeveEnd - 0.001;
    for (const r of ar) { r.cx = sx; r.rx *= S; r.rz *= S; if (cloth(r.y) || r.y > m.ySh - 0.01) { r.rx += slv; r.rz += slv; } }
    const sleeveColor = v => cloth(v.y) ? top.color : skin;
    if (isFinite(sleeveEnd)) splitAt(ar, sleeveEnd);
    parts.push(tube(ar, ASEG, { capTop: true, color: sleeveColor, weights: armW(side) }));
    parts.push(ellipsoid(new THREE.Vector3(sx, m.wrist - m.handL * 0.5, 0.005), [0.02 * S, m.handL * 0.5, 0.038 * S], 8, 5, { color: skin, weights: one(hand) }));
  }
  // ---- dupatta (U drape across the chest, over the left shoulder, down the back)
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (d.dupatta) {
    const pts = [
      { p: V(0.14, m.hipJ - 0.04, T.hips[1] + 0.05), side: V(0.7, 0.7, 0), out: V(0.3, 0, 1) },
      { p: V(0.1, m.spineY + 0.02, T.waist[1] + 0.04), side: V(0.75, 0.65, 0), out: V(0.2, 0, 1) },
      { p: V(-0.03, m.chestY + 0.02, T.chest[1] + 0.035), side: V(0.8, 0.6, 0), out: V(-0.1, 0.1, 1) },
      { p: V(-0.12, m.ySh + 0.0, T.shoulders[1] * 0.3), side: V(0.9, 0, 0.3), out: V(-0.3, 1, 0) },
      { p: V(-0.14, m.ySh - 0.03, -T.shoulders[1] - 0.025), side: V(1, 0, 0), out: V(-0.2, 0.3, -1) },
      { p: V(-0.14, m.spineY, -T.waist[1] - 0.045), side: V(1, 0, 0), out: V(0, 0, -1) },
      { p: V(-0.13, m.hipJ - 0.12, -T.hips[1] - 0.045), side: V(1, 0, 0), out: V(0, 0, -1) }
    ];
    parts.push(strip(pts, t => 0.11 + 0.05 * Math.abs(t - 0.5) * 2, { color: v => d.dupatta, weights: torsoW, subdiv: 4 }));
  }
  // ---- saree pallu: broad band from right hip across to the left shoulder, hanging down the back
  if (d.pallu) {
    const bodyC = d.bottom.color, border = d.bottom.border;
    const pts = [
      { p: V(0.12, m.hipsY, T.hips[1] + 0.03), side: V(0.6, 0.8, 0), out: V(0.3, 0, 1) },
      { p: V(0.03, m.chestY - 0.03, T.chest[1] + 0.035), side: V(0.75, 0.66, 0), out: V(0, 0, 1) },
      { p: V(-0.11, m.ySh + 0.005, 0.02), side: V(0.8, 0, 0.6), out: V(-0.3, 1, 0.2) },
      { p: V(-0.14, m.ySh - 0.05, -T.shoulders[1] - 0.03), side: V(1, 0, 0), out: V(0, 0.2, -1) },
      { p: V(-0.14, m.spineY, -T.waist[1] - 0.045), side: V(1, 0, 0), out: V(0, 0, -1) },
      { p: V(-0.12, m.hipJ - 0.12, -T.hips[1] - 0.04), side: V(1, 0, 0), out: V(0, 0, -1) },
      { p: V(-0.1, m.knee, -T.hips[1] - 0.02), side: V(1, 0, 0), out: V(0, 0, -1) }
    ];
    parts.push(strip(pts, t => 0.16 + 0.06 * t, { color: v => v.y < m.spineY - 0.05 && v.z < 0 ? border : bodyC, weights: torsoW, subdiv: 4 }));
  }
  // ---- props built into the mesh (weighted to the hand)
  if (d.prop === 'tray') {
    const hx = m.shX, hy = m.wrist - m.handL * 0.5, mat = new THREE.Matrix4().makeTranslation(0, 0, 0);
    parts.push(tube([{ y: hy + 0.012, rx: 0.17, rz: 0.17, cx: hx + 0.02, cz: 0.0 }, { y: hy + 0.022, rx: 0.17, rz: 0.17, cx: hx + 0.02 }, { y: hy + 0.03, rx: 0.15, rz: 0.15, cx: hx + 0.02 }], 14, { capTop: true, capBottom: true, color: col('#d8d4cc'), weights: one(BI.rHand), matrix: mat }));
  }
  if (d.prop === 'dumbbells') for (const side of ['l', 'r']) {
    const sx = side === 'l' ? -m.shX : m.shX, hy = m.wrist - m.handL * 0.5, hand = BI[side + 'Hand'];
    const rot = new THREE.Matrix4().makeRotationZ(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(sx, hy, 0.02));
    parts.push(tube([{ y: -0.11, rx: 0.028, rz: 0.028 }, { y: -0.07, rx: 0.028, rz: 0.028 }, { y: -0.065, rx: 0.012, rz: 0.012 }, { y: 0.065, rx: 0.012, rz: 0.012 }, { y: 0.07, rx: 0.028, rz: 0.028 }, { y: 0.11, rx: 0.028, rz: 0.028 }], 8, { capTop: true, capBottom: true, matrix: rot, color: col('#3a3a3f'), weights: one(hand), center: new THREE.Vector3(sx, hy, 0.02) }));
  }

  const geometry = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return { geometry, m };
}

// ------------------------------------------------------------- skeleton
function buildSkeleton(m) {
  const pos = {
    hips: [0, m.hipsY, 0], spine: [0, m.spineY, 0], chest: [0, m.chestY, 0], neck: [0, m.ySh, 0], head: [0, m.chin - 0.01, 0],
    lShoulder: [-0.06 * m.s, m.ySh, 0], lUpperArm: [-m.shX, m.ySh - 0.01, 0], lForearm: [-m.shX, m.elbow, 0], lHand: [-m.shX, m.wrist, 0],
    rShoulder: [0.06 * m.s, m.ySh, 0], rUpperArm: [m.shX, m.ySh - 0.01, 0], rForearm: [m.shX, m.elbow, 0], rHand: [m.shX, m.wrist, 0],
    lThigh: [-m.hx, m.hipJ, 0], lShin: [-m.hx, m.knee, 0], lFoot: [-m.hx, m.ankle, 0], rThigh: [m.hx, m.hipJ, 0], rShin: [m.hx, m.knee, 0], rFoot: [m.hx, m.ankle, 0]
  };
  const bones = {}, list = [], rest = {};
  for (const name of BONES) {
    const b = new THREE.Bone(); b.name = name; const p = pos[name], par = PARENT[name];
    const pp = par ? pos[par] : [0, 0, 0];
    b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
    rest[name] = b.position.clone();
    if (/UpperArm|Thigh/.test(name)) b.rotation.order = 'YXZ';
    bones[name] = b; list.push(b);
    if (par) bones[par].add(b);
  }
  return { bones, list, rest };
}

// ------------------------------------------------------------- posing
function resetPose(p) {
  for (const n of BONES) { const b = p.b[n]; b.position.copy(p.rest[n]); b.rotation.set(0, 0, 0); }
}
function armPose(p, side, fwd, out, elbow, hand = 0.08, yaw = 0) {
  const s = side === 'l' ? -1 : 1;
  const ua = p.b[side + 'UpperArm'], fa = p.b[side + 'Forearm'], h = p.b[side + 'Hand'];
  ua.rotation.x = -fwd; ua.rotation.z = s * out; ua.rotation.y = -s * yaw;
  fa.rotation.x = -elbow; h.rotation.x = -hand;
}
function legPose(p, side, fwd, out, knee, foot) {
  const s = side === 'l' ? -1 : 1;
  p.b[side + 'Thigh'].rotation.x = -fwd; p.b[side + 'Thigh'].rotation.z = s * out; p.b[side + 'Shin'].rotation.x = knee; p.b[side + 'Foot'].rotation.x = foot;
}
/** Planar two-bone IK: target (dz forward, dy up) from the hip joint. Returns [thighFwd, kneeFlex]. */
function legIK(m, dz, dy) {
  const L1 = m.thighL, L2 = m.shinL; let d = Math.hypot(dz, dy); d = clamp(d, Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.005);
  const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  const alpha = Math.atan2(dz, -dy), beta = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  return [alpha + beta, knee];
}
const breatheOf = (p, t) => Math.sin(TAU * 0.22 * t + p.sd);

function poseWalk(p, t, run, waiter = false) {
  const m = p.m, b = p.b, v = p.speed, L = m.legLen;
  const cadence = run ? clamp(2.5 + (v - 2.5) * 0.25, 2.3, 3.1) : clamp(1.95 + (v - 1.1) * 0.45, 1.6, 2.3);
  const step = v / cadence, A = Math.asin(clamp(step / (2 * L), 0, 0.75));
  const ph = Math.PI * cadence * t + p.phase * TAU;
  const drop = L * (1 - Math.cos(A));
  b.hips.position.set(0.018 * Math.cos(ph), m.hipsY - drop * (0.5 - 0.5 * Math.cos(2 * ph)) - (run ? 0.03 : 0.004) + (run ? 0.035 * Math.max(0, -Math.cos(2 * ph)) : 0), 0);
  b.hips.rotation.y = 0.09 * Math.sin(ph); b.hips.rotation.z = 0.03 * Math.cos(ph);
  b.spine.rotation.x = (run ? 0.18 : 0.03) - 0.01 * breatheOf(p, t); b.spine.rotation.y = -0.05 * Math.sin(ph); b.spine.rotation.z = -0.02 * Math.cos(ph);
  b.chest.rotation.y = -0.09 * Math.sin(ph);
  b.head.rotation.y = 0.05 * Math.sin(ph) + p.look; b.head.rotation.x = run ? -0.05 : 0.02;
  const armAmp = run ? 0.6 : clamp(A * 1.1, 0.12, 0.5);
  for (const [side, s] of [['l', ph], ['r', ph + Math.PI]]) {
    const fwd = A * tri(s);
    const knee = 0.06 + (run ? 1.55 : 1.0) * bump(s + 0.2) + 0.18 * bump(2 * (s - 0.8 * Math.PI));
    const toe = 0.55 * bump(s - 1.5 * Math.PI + 0.25, 4) - 0.28 * bump(s - 0.5 * Math.PI + 0.15, 4);
    legPose(p, side, fwd, 0.03, knee, fwd - knee + toe);
    if (waiter && side === 'r') { armPose(p, 'r', 0.3, 0.22, 2.3, 0, 0); b.rHand.rotation.x = 0.3 + 2.3; b.rHand.rotation.z = -0.22; }
    else { const af = -armAmp * Math.sin(s); armPose(p, side, af, 0.1 + (run ? 0.1 : 0), run ? 1.5 : 0.3 + 0.3 * Math.max(0, af), run ? 0.3 : 0.1); }
  }
}
function idleArms(p, t, style) {
  const br = breatheOf(p, t), sway = 0.02 * Math.sin(0.35 * t + p.sd);
  switch (style) {
    case 'behind': armPose(p, 'l', -0.32, 0.12, 0.95, 0.1, -0.3); armPose(p, 'r', -0.32, 0.12, 0.95, 0.1, -0.3); break;
    case 'hips': armPose(p, 'l', 0.12, 0.42, 1.45, 0.3, 0.5); armPose(p, 'r', 0.12, 0.42, 1.45, 0.3, 0.5); break;
    case 'clasped': armPose(p, 'l', 0.3, 0.04, 1.2 + 0.02 * br, 0.2, 0.55); armPose(p, 'r', 0.3, 0.04, 1.2 + 0.02 * br, 0.2, 0.55); break;
    case 'crossed': armPose(p, 'l', 0.45, 0.02, 1.95, 0.3, 0.95); armPose(p, 'r', 0.5, 0.02, 1.9, 0.3, 0.95); break;
    default: armPose(p, 'l', 0.05 + sway, 0.1, 0.22 + 0.03 * br); armPose(p, 'r', 0.05 - sway, 0.1, 0.22 + 0.03 * br);
  }
}
function poseIdle(p, t, { arms = p.idleStyle, headFree = true } = {}) {
  const m = p.m, b = p.b, br = breatheOf(p, t), shift = Math.sin(0.33 * t + p.sd);
  b.hips.position.set(0.02 * shift, m.hipsY - 0.006 + 0.002 * br, 0);
  b.hips.rotation.z = -0.035 * shift; b.spine.rotation.z = 0.035 * shift; b.spine.rotation.x = 0.02 - 0.012 * br;
  b.chest.rotation.z = 0.01 * shift;
  if (headFree) {
    const sig = Math.sin(0.19 * t + p.sd * 1.7); const turn = smooth((sig - 0.55) / 0.35) * p.lookSide * 0.45;
    b.head.rotation.y = turn * 0.6 + 0.03 * Math.sin(0.5 * t + p.sd) + p.look; b.neck.rotation.y = turn * 0.4;
    b.head.rotation.x = 0.02 * Math.sin(0.3 * t + p.sd * 2);
  }
  idleArms(p, t, arms);
  const kl = 0.03 + 0.06 * Math.max(0, shift), kr = 0.03 + 0.06 * Math.max(0, -shift);
  legPose(p, 'l', 0, 0.05, kl, -kl); legPose(p, 'r', 0.02, 0.05, kr, 0.02 - kr);
}
function poseSit(p, t, { dine = false } = {}) {
  const m = p.m, b = p.b, seat = p.seat ?? 0.46, br = breatheOf(p, t);
  const hipJ = seat + 0.075 * m.s, dy = m.ankle - hipJ;
  let dz = Math.sqrt(Math.max(0, m.thighL * m.thighL + m.shinL * m.shinL - dy * dy));
  if (dy * dy > (m.thighL + m.shinL - 0.01) ** 2) dz = 0.05;
  const [fwd, knee] = legIK(m, dz, dy);
  b.hips.position.set(0, hipJ + (m.hipsY - m.hipJ), 0);
  b.hips.rotation.x = -0.1; // slight posterior pelvic tilt
  b.spine.rotation.x = (dine ? 0.3 : 0.14) - 0.012 * br; b.chest.rotation.x = 0.02;
  b.head.rotation.x = dine ? 0.15 : 0.0; b.head.rotation.y = p.look + 0.04 * Math.sin(0.4 * t + p.sd);
  legPose(p, 'l', fwd - 0.1, 0.09, knee, fwd - knee); legPose(p, 'r', fwd - 0.1, 0.09, knee, fwd - knee);
  if (dine) {
    const c = ((t * 0.27 + p.phase) % 1 + 1) % 1;
    const lift = kf(c, [[0, 0], [0.3, 0], [0.42, 1], [0.55, 1], [0.68, 0]]);
    armPose(p, 'r', lerp(0.45, 0.65, lift), lerp(0.05, -0.12, lift), lerp(1.45, 2.55, lift), 0.1, lerp(0.35, 0.45, lift));
    armPose(p, 'l', 0.42, 0.05, 1.5 + 0.03 * br, 0.1, 0.3);
    b.head.rotation.x = 0.15 + 0.12 * lift;
  } else {
    const st = p.idleStyle === 'crossed' ? 'crossed' : 'lap';
    if (st === 'crossed') idleArms(p, t, 'crossed'); else { armPose(p, 'l', 0.55, 0.05, 1.0 + 0.02 * br, 0.1, 0.25); armPose(p, 'r', 0.55, 0.05, 1.0 + 0.02 * br, 0.1, 0.25); }
  }
}
function poseCycle(p, t) {
  const m = p.m, b = p.b, seat = p.seat ?? 0.92;
  const hipJ = seat + 0.07 * m.s;
  b.hips.position.set(0, hipJ + (m.hipsY - m.hipJ), 0); b.hips.rotation.x = 0.25;
  b.spine.rotation.x = 0.2; b.chest.rotation.x = 0.1; b.head.rotation.x = -0.4;
  const crankR = 0.17, cz = 0.14, cy = -(0.5 * m.s + 0.08), cad = TAU * 1.05;
  for (const [side, ph] of [['l', 0], ['r', Math.PI]]) {
    const a = cad * t + p.phase * TAU + ph;
    const dz = cz + crankR * Math.sin(a), dy = cy + crankR * Math.cos(a);
    const [fwd, knee] = legIK(m, dz, dy);
    legPose(p, side, fwd + 0.25, 0.03, knee, fwd - knee - 0.2);
  }
  armPose(p, 'l', 0.95, 0.12, 0.25, 0.2); armPose(p, 'r', 0.95, 0.12, 0.25, 0.2);
}
function poseLift(p, t) {
  poseIdle(p, t, { arms: 'none', headFree: false });
  const b = p.b, w = TAU * 0.42 * t + p.phase * TAU;
  const curl = s => 0.25 + 1.95 * smooth(0.5 - 0.5 * Math.cos(s));
  armPose(p, 'l', 0.12, 0.08, curl(w), 0.15, 0.1); armPose(p, 'r', 0.12, 0.08, curl(w + Math.PI), 0.15, 0.1);
  b.head.rotation.x = 0.05; b.spine.rotation.x = 0.03;
}
function poseReception(p, t) {
  poseIdle(p, t, { arms: 'none' });
  const b = p.b, g1 = Math.sin(1.3 * t + p.sd), g2 = Math.sin(0.9 * t + p.sd * 2);
  armPose(p, 'l', 0.38, 0.06, 1.42 + 0.03 * g2, 0.15, 0.35);
  armPose(p, 'r', 0.4 + 0.08 * Math.max(0, g1), 0.08, 1.4 + 0.22 * Math.max(0, g1), 0.1 + 0.2 * g1, 0.3 - 0.2 * Math.max(0, g1));
  b.head.rotation.x += 0.04 * Math.max(0, Math.sin(0.7 * t + p.sd));
}
function posePhone(p, t) {
  poseIdle(p, t, { arms: 'none', headFree: false });
  const b = p.b;
  if (p.phoneStyle === 'ear') {
    armPose(p, 'r', 0.5, -0.17, 2.75, -0.1, 0.0);
    armPose(p, 'l', 0.08, 0.1, 0.25, 0.1); b.head.rotation.z = 0.12; b.head.rotation.y = p.look + 0.04 * Math.sin(0.5 * t + p.sd);
  } else {
    armPose(p, 'l', 0.32, -0.08, 1.8, 0.3, 0.35); armPose(p, 'r', 0.32, -0.08, 1.8, 0.3, 0.35);
    b.head.rotation.x = 0.45; b.neck.rotation.x = 0.15;
  }
}
function poseSwim(p, t) {
  const m = p.m, b = p.b, c = ((t / 2.4 + p.phase) % 1 + 1) % 1;
  b.hips.position.set(0, -0.12 - 0.01 * Math.sin(c * TAU), 0);
  b.hips.rotation.x = Math.PI / 2 - 0.18 - 0.06 * kf(c, [[0, 0], [0.35, 1], [0.6, 0]]);
  b.spine.rotation.x = -0.08; b.chest.rotation.x = -0.08; b.neck.rotation.x = -0.45; b.head.rotation.x = -0.8;
  // Arms: glide (overhead) -> outward pull -> recover under chest -> extend.
  const flex = kf(c, [[0, 2.9], [0.3, 2.0], [0.5, 1.5], [0.72, 2.9]]);
  const out = kf(c, [[0, 0.15], [0.3, 1.1], [0.5, 0.25], [0.72, 0.15]]);
  const elbow = kf(c, [[0, 0.05], [0.3, 1.1], [0.5, 1.9], [0.72, 0.05]]);
  armPose(p, 'l', flex, out, elbow, 0, 0); armPose(p, 'r', flex, out, elbow, 0, 0);
  // Legs: frog kick, slightly later than the arm pull.
  const kneeF = kf(c, [[0.25, 0.05], [0.5, 1.6], [0.65, 0.3], [0.8, 0.05]]);
  const thigh = kf(c, [[0.25, -0.05], [0.5, 0.7], [0.65, 0.1], [0.8, -0.05]]);
  const spread = kf(c, [[0.25, 0.05], [0.5, 0.45], [0.65, 0.35], [0.8, 0.05]]);
  legPose(p, 'l', thigh, spread, kneeF, 0.45); legPose(p, 'r', thigh, spread, kneeF, 0.45);
}
function poseLounge(p, t) {
  const m = p.m, b = p.b, seat = p.seat ?? 0.38, br = breatheOf(p, t), lean = 1.05;
  b.hips.position.set(0, seat + 0.07 * m.s + (m.hipsY - m.hipJ) * Math.cos(lean), -0.02);
  b.hips.rotation.x = -lean; b.spine.rotation.x = 0.08 - 0.012 * br; b.chest.rotation.x = 0.06; b.head.rotation.x = 0.4 + 0.03 * Math.sin(0.3 * t + p.sd); b.head.rotation.y = p.look * 0.5;
  legPose(p, 'l', Math.PI / 2 - lean - 0.08, 0.05, 0.3, -0.5); legPose(p, 'r', Math.PI / 2 - lean - 0.04, 0.05, 0.22, -0.5);
  armPose(p, 'l', 0.35, 0.12, 1.25 + 0.02 * br, 0.1, 0.4); armPose(p, 'r', 0.3, 0.14, 1.1 + 0.02 * br, 0.1, 0.35);
}
function applyPose(p) {
  const t = p.t;
  resetPose(p);
  switch (p.pose) {
    case 'walk': case 'stroll-pair': poseWalk(p, t, false); break;
    case 'run': poseWalk(p, t, true); break;
    case 'waiter': poseWalk(p, t, false, true); break;
    case 'sit': poseSit(p, t); break;
    case 'dine': poseSit(p, t, { dine: true }); break;
    case 'cycle': poseCycle(p, t); break;
    case 'lift': poseLift(p, t); break;
    case 'reception': poseReception(p, t); break;
    case 'swim': poseSwim(p, t); break;
    case 'lounge': poseLounge(p, t); break;
    case 'phone': posePhone(p, t); break;
    default: poseIdle(p, t);
  }
}

// ------------------------------------------------------------- paths
function buildPath(points) {
  const pts = points.map(q => new THREE.Vector3(q[0], q[1], q[2]));
  const cum = [0]; let total = 0;
  for (let i = 0; i < pts.length; i++) { total += pts[i].distanceTo(pts[(i + 1) % pts.length]); cum.push(total); }
  return { pts, cum, total };
}
const _pp = new THREE.Vector3(), _pd = new THREE.Vector3();
function samplePath(path, s, outPos, outDir) {
  const { pts, cum, total } = path; s = ((s % total) + total) % total;
  let i = 0; while (i < pts.length - 1 && cum[i + 1] <= s) i++;
  const a = pts[i], b = pts[(i + 1) % pts.length], seg = cum[i + 1] - cum[i], t = seg > 0 ? (s - cum[i]) / seg : 0;
  outPos.lerpVectors(a, b, t); outDir.subVectors(b, a).setY(0).normalize();
}

// ------------------------------------------------------------- system
const POSES = ['walk', 'idle', 'sit', 'dine', 'run', 'cycle', 'lift', 'waiter', 'reception', 'swim', 'lounge', 'phone', 'stroll-pair'];
const VARIANTS = ['auto', 'saree', 'salwar', 'hijab-salwar', 'panjabi', 'shirt', 'child', 'gym', 'swim', 'staff'];

export function createPublicPeople({ renderer } = {}) {
  const root = new THREE.Group();
  root.name = 'Procedural people · authored for this project';
  root.userData.excludeFromExport = false;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  material.name = 'Procedural people (vertex colours)';
  const phoneMaterial = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.4, metalness: 0.1, emissive: 0x9fc8ff, emissiveIntensity: 0.25 });
  const phoneGeometry = new THREE.BoxGeometry(0.07, 0.145, 0.009);
  const people = [], handles = new Set();
  const stats = { people: 0, triangles: 0, drawCalls: 0, animated: true, localOnly: false, licence: 'Authored procedurally for this project', updateMs: 0 };
  let frame = 0, idCounter = 1, evening = false;
  const camPos = new THREE.Vector3(), camDir = new THREE.Vector3(), wp = new THREE.Vector3(), toCam = new THREE.Vector3();

  function makePerson(spec, pose, variant, seed, pair = null) {
    const rng = mulberry32(seed * 7919 + 17);
    const v = variant === 'auto' ? autoVariant(pose, rng) : variant;
    const d = describe(v, pose, seed);
    d.prop = pose === 'waiter' ? 'tray' : pose === 'lift' ? 'dumbbells' : null;
    const { geometry, m } = buildBody(d);
    const { bones, list, rest } = buildSkeleton(m);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.add(bones.hips);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(list));
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, m.H * 0.5, 0), m.H * 0.95);
    mesh.frustumCulled = true;
    mesh.name = `person · ${v} · ${pose}`;
    const object = new THREE.Group(); object.name = mesh.name; object.add(mesh);
    const p = {
      id: idCounter++, object, mesh, b: bones, rest, m, d, pose, variant: v, t: rng() * 20, pending: 0, speed: spec.speed ?? (pose === 'run' ? 2.6 : 1.1), phase: spec.phase ?? rng(),
      seat: spec.seat, sd: rng() * TAU, look: (rng() - .5) * 0.3, lookSide: rng() < .5 ? -1 : 1, idleStyle: pick(rng, ['relaxed', 'relaxed', 'behind', 'clasped', 'crossed', 'hips']),
      phoneStyle: rng() < .5 ? 'ear' : 'down', path: spec.path ? buildPath(spec.path) : null, dist: 0, yaw: spec.rotation || 0, lateral: 0, trail: 0, pair, phone: null
    };
    if (p.d.sex === 'f' && p.idleStyle === 'hips') p.idleStyle = 'clasped';
    if (pose === 'phone') {
      const phone = new THREE.Mesh(phoneGeometry, phoneMaterial); phone.castShadow = false;
      if (p.phoneStyle === 'ear') phone.position.set(-0.03, -m.handL * 0.5, 0.03); else { phone.position.set(0, -m.handL * 0.55, 0.045); phone.rotation.x = -0.9; }
      bones.rHand.add(phone); p.phone = phone;
    }
    object.scale.setScalar(spec.scale ?? 1);
    object.position.set(spec.x || 0, spec.y || 0, spec.z || 0);
    object.rotation.y = spec.rotation || 0;
    (spec.parent || root).add(object);
    p.t = rng() * 20; if (p.path) placeOnPath(p, 0); applyPose(p);
    people.push(p);
    stats.people++; stats.triangles += geometry.index.count / 3; stats.drawCalls += 1 + (p.phone ? 1 : 0);
    return p;
  }
  function disposePerson(p) {
    const i = people.indexOf(p); if (i < 0) return;
    people.splice(i, 1);
    p.object.parent?.remove(p.object);
    stats.people--; stats.triangles -= p.mesh.geometry.index.count / 3; stats.drawCalls -= 1 + (p.phone ? 1 : 0);
    p.mesh.geometry.dispose(); p.mesh.skeleton.dispose();
  }

  function spawn(spec = {}) {
    const pose = POSES.includes(spec.pose) ? spec.pose : 'idle';
    const variant = VARIANTS.includes(spec.variant) ? spec.variant : 'auto';
    const seed = spec.seed ?? Math.floor(Math.random() * 1e9);
    let handle;
    if (pose === 'stroll-pair') {
      const group = new THREE.Group(); group.name = 'stroll pair'; (spec.parent || root).add(group);
      const pairPhase = spec.phase ?? Math.random(), pairRng = mulberry32(seed);
      const members = [0, 1].map(i => {
        const q = makePerson({ ...spec, parent: group, x: (spec.x || 0) + (i ? 0.35 : -0.35), phase: (pairPhase + i * 0.37) % 1 }, 'walk', variant === 'auto' ? autoVariant('walk', pairRng) : variant, seed + i * 101, group);
        q.lateral = i ? 0.35 : -0.35; q.trail = i ? 0.12 : 0; q.pairPhase = pairPhase; q.speed = spec.speed ?? 1.0;
        return q;
      });
      handle = { object: group, members, setPose(np) { for (const q of members) { q.pose = np === 'stroll-pair' ? 'walk' : np; } }, dispose() { for (const q of members) disposePerson(q); group.parent?.remove(group); handles.delete(handle); } };
      for (const q of members) q.handle = handle;
    } else {
      const p = makePerson(spec, pose, variant, seed);
      handle = { object: p.object, person: p, setPose(np) { p.pose = POSES.includes(np) && np !== 'stroll-pair' ? np : 'idle'; applyPose(p); }, dispose() { disposePerson(p); handles.delete(handle); } };
      p.handle = handle;
    }
    handles.add(handle);
    return handle;
  }
  function remove(handle) { if (handle && handles.has(handle)) handle.dispose(); }

  function placeOnPath(p, dtAcc) {
    const s = (p.pairPhase ?? p.phase) * p.path.total + p.dist - p.trail;
    samplePath(p.path, s, _pp, _pd);
    const targetYaw = Math.atan2(_pd.x, _pd.z);
    if (!p.onPath) { p.onPath = true; p.yaw = targetYaw; }
    let dy = targetYaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    p.yaw += dy * (1 - Math.exp(-5 * dtAcc));
    if (p.lateral) { _pp.x += -_pd.z * p.lateral; _pp.z += _pd.x * p.lateral; }
    p.object.position.copy(_pp); p.object.rotation.y = p.yaw;
  }

  function update(dt, camera) {
    const t0 = performance.now();
    dt = Math.min(Math.max(dt || 0, 0), 0.1); frame++;
    if (camera) { camera.getWorldPosition(camPos); camera.getWorldDirection(camDir); }
    for (const p of people) {
      p.t += dt; p.pending += dt;
      if (p.path) p.dist += p.speed * dt;
      if (camera) {
        const o = p.object; const par = o.parent;
        if (par) wp.copy(o.position).applyMatrix4(par.matrixWorld); else wp.copy(o.position);
        const dist = wp.distanceTo(camPos);
        if (dist > 400) continue;
        if (dist > 120 && ((frame + p.id) & 3) !== 0) continue;
        if (dist > 30) { toCam.subVectors(wp, camPos).divideScalar(dist); if (toCam.dot(camDir) < -0.3) continue; }
      }
      const acc = p.pending; p.pending = 0;
      if (p.path) placeOnPath(p, acc);
      applyPose(p);
    }
    stats.updateMs = stats.updateMs * 0.9 + (performance.now() - t0) * 0.1;
  }
  function setEvening(on) { evening = !!on; phoneMaterial.emissiveIntensity = evening ? 1.6 : 0.25; }

  return { root, spawn, remove, update, stats, setEvening, material, poses: POSES.slice(), variants: VARIANTS.slice() };
}

export { POSES as PUBLIC_PEOPLE_POSES, VARIANTS as PUBLIC_PEOPLE_VARIANTS };
