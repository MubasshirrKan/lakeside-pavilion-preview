import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Interpretive Purbachal context: land east, west and north of the plot, a
// wide lake basin to the south with a far shore, canal channels, a road grid
// with dividers, plots of mid-rise buildings, a hazy distant skyline and two
// slow sailing boats. Nothing here claims to be a survey of the real area; it
// gives the renders a believable horizon and neighbours.

let seed = 1337;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// Water openings in the land (x0,x1,z0,z1). Everything else is land.
export const WATER = [
  { x0: -2400, x1: 2400, z0: 95, z1: 470, name: 'Lake basin' },
  { x0: 300, x1: 372, z0: -2400, z1: 95, name: 'East canal' },
  { x0: -372, x1: -300, z0: -2400, z1: 95, name: 'West canal' },
  { x0: -2400, x1: 2400, z0: -760, z1: -700, name: 'North canal' },
  { x0: -2400, x1: 2400, z0: 760, z1: 830, name: 'Far-shore canal' },
];
// The plot itself (site slab) must stay out of the generated land to avoid
// coplanar surfaces: site slab is 198 × 191 m centred (0, −23).
const SITE = { x0: -100, x1: 100, z0: -120, z1: 95 };

function isWater(x, z) { return WATER.some(w => x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1); }
function inSite(x, z) { return x > SITE.x0 - 6 && x < SITE.x1 + 6 && z > SITE.z0 - 6 && z < SITE.z1 + 6; }

export function createContext({ textures = {} } = {}) {
  const group = new THREE.Group(); group.name = 'Interpretive Purbachal context';
  group.userData.excludeFromExport = true;
  const treeLinePlacements = [];

  // --- Land -----------------------------------------------------------------
  // Land is a set of rectangles that avoid the water openings and the site.
  const landMaterial = new THREE.MeshStandardMaterial({ name: 'Context grassland', color: 0x9fae86, roughness: 1, vertexColors: true });
  if (textures.grass) { landMaterial.map = textures.grass.map; landMaterial.normalMap = textures.grass.normalMap; landMaterial.normalScale.set(0.4, 0.4); landMaterial.color.setHex(0xc9d6b0); }
  const landRects = [];
  const cells = 24, extent = 2400, step = (extent * 2) / cells;
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    const x0 = -extent + i * step, z0 = -extent + j * step, x1 = x0 + step, z1 = z0 + step;
    // Subdivide cells intersecting water or the site into finer strips.
    const sub = (WATER.some(w => x1 > w.x0 && x0 < w.x1 && z1 > w.z0 && z0 < w.z1) || (x1 > SITE.x0 && x0 < SITE.x1 && z1 > SITE.z0 && z0 < SITE.z1)) ? 10 : 1;
    const s = step / sub;
    for (let a = 0; a < sub; a++) for (let b = 0; b < sub; b++) {
      const cx0 = x0 + a * s, cz0 = z0 + b * s, cx = cx0 + s / 2, cz = cz0 + s / 2;
      if (isWater(cx, cz) || inSite(cx, cz)) continue;
      landRects.push([cx0, cz0, s]);
    }
  }
  const landGeos = landRects.map(([x, z, s]) => {
    const g = new THREE.PlaneGeometry(s, s, 1, 1); g.rotateX(-Math.PI / 2); g.translate(x + s / 2, 0, z + s / 2);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + (uv.getX(k)) * s) / 3.6, (z + (1 - uv.getY(k)) * s) / 3.6);
    const col = new Float32Array(uv.count * 3);
    const pos = g.attributes.position;
    for (let k = 0; k < uv.count; k++) { const px = pos.getX(k), pz = pos.getZ(k); const n = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(px * 0.011 + Math.cos(pz * 0.007) * 2.1) * Math.cos(pz * 0.0135 + 0.6)); col[k * 3] = n; col[k * 3 + 1] = n * (0.97 + 0.03 * Math.sin(px * 0.05)); col[k * 3 + 2] = n * 0.92; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const land = new THREE.Mesh(mergeGeometries(landGeos, false), landMaterial);
  land.position.y = -0.12; land.receiveShadow = true; land.name = 'Context land'; group.add(land);
  landGeos.forEach(g => g.dispose());

  // Soft shoreline edge: a slightly darker sandy band around every water body.
  const shoreMaterial = new THREE.MeshStandardMaterial({ name: 'Context shoreline', color: 0xa89f86, roughness: 1 });
  const shoreGeos = [];
  for (const w of WATER) {
    const band = 1.6;
    for (const [x0, x1, z0, z1] of [[w.x0 - band, w.x0, w.z0 - band, w.z1 + band], [w.x1, w.x1 + band, w.z0 - band, w.z1 + band], [w.x0, w.x1, w.z0 - band, w.z0], [w.x0, w.x1, w.z1, w.z1 + band]]) {
      if (x1 - x0 <= 0 || z1 - z0 <= 0) continue;
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); shoreGeos.push(g);
    }
  }
  const shore = new THREE.Mesh(mergeGeometries(shoreGeos, false), shoreMaterial); shore.position.y = -0.1; shore.name = 'Context shoreline'; group.add(shore);

  // --- Roads with dividers ----------------------------------------------------
  const asphalt_ = new THREE.MeshStandardMaterial({ name: 'Context asphalt', color: 0x5a5f5e, roughness: 0.95 }); const asphalt = asphalt_;
  if (textures.asphalt) { asphalt.map = textures.asphalt.map; asphalt.normalMap = textures.asphalt.normalMap; asphalt.roughnessMap = textures.asphalt.roughnessMap; asphalt.color.setHex(0xb9bcbc); }
  const kerbMat = new THREE.MeshStandardMaterial({ name: 'Context kerbs and dividers', color: 0xcfcbbd, roughness: 0.9 });
  const lineMat = new THREE.MeshStandardMaterial({ name: 'Context lane markings', color: 0xe4e2d6, roughness: 0.9 });
  const roadGeos = [], kerbGeos = [], lineGeos = [];
  const roads = [];
  // East–west roads (z) and north–south roads (x). The site's own 60 ft road is at z = −124 (x ±155) in model.js; extend it.
  const ewZ = [-124, -330, -560, -880, -1120, -1400, 560, 660, 1000, 1300];
  const nsX = [-200, -480, -760, -1100, -1500, 200, 480, 760, 1100, 1500];
  function road(x0, x1, z0, z1, width, divider = true) {
    const horizontal = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = horizontal ? x1 - x0 : z1 - z0;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const g = new THREE.BoxGeometry(horizontal ? len : width, 0.14, horizontal ? width : len).toNonIndexed();
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (horizontal ? len : width) / 3, uv.getY(k) * (horizontal ? width : len) / 3);
    g.translate(cx, 0, cz); roadGeos.push(g);
    for (const side of [-1, 1]) {
      const k = new THREE.BoxGeometry(horizontal ? len : 0.6, 0.3, horizontal ? 0.6 : len).toNonIndexed();
      k.translate(cx + (horizontal ? 0 : side * (width / 2 + 0.3)), 0.08, cz + (horizontal ? side * (width / 2 + 0.3) : 0)); kerbGeos.push(k);
    }
    if (divider) { const d = new THREE.BoxGeometry(horizontal ? len : 1.2, 0.34, horizontal ? 1.2 : len).toNonIndexed(); d.translate(cx, 0.1, cz); kerbGeos.push(d); }
    for (let t = 0; t < len; t += 12) {
      for (const off of divider ? [-width / 4, width / 4] : [0]) {
        const l = new THREE.BoxGeometry(horizontal ? 4 : 0.15, 0.02, horizontal ? 0.15 : 4).toNonIndexed();
        l.translate(horizontal ? x0 + t + 2 : cx + off, 0.085, horizontal ? cz + off : z0 + t + 2); lineGeos.push(l);
      }
    }
    roads.push({ x0, x1, z0, z1, horizontal, width });
    // Tree lines on both verges.
    for (let t = 8; t < len; t += 11 + rnd() * 9) for (const side of [-1, 1]) {
      if (rnd() < 0.22) continue;
      const lateral = width / 2 + 4.5 + rnd() * 4;
      const x = horizontal ? x0 + t : cx + side * lateral, z = horizontal ? cz + side * lateral : z0 + t;
      if (isWater(x, z) || inSite(x, z)) continue;
      treeLinePlacements.push({ x, y: 0, z, height: 7.5 + rnd() * 4 });
    }
  }
  for (const z of ewZ) {
    // Break at canals and at the site's own road.
    const segments = [[-2300, -380], [-292, 292], [380, 2300]];
    for (const [a, b] of segments) {
      if (z === -124 && a === -292) continue; // the model already has this stretch
      road(a, b, z - 9, z + 9, 18.3);
    }
  }
  for (const x of nsX) {
    const segments = [[-2300, -770], [-690, 85], [480, 750], [840, 2300]];
    for (const [a, b] of segments) road(x - 7, x + 7, a, b, 14, false);
  }
  const roadMesh = new THREE.Mesh(mergeGeometries(roadGeos, false), asphalt); roadMesh.position.y = 0.0; roadMesh.receiveShadow = true; roadMesh.name = 'Context roads'; group.add(roadMesh);
  const kerbMesh = new THREE.Mesh(mergeGeometries(kerbGeos, false), kerbMat); kerbMesh.name = 'Context kerbs'; group.add(kerbMesh);
  const lineMesh = new THREE.Mesh(mergeGeometries(lineGeos, false), lineMat); lineMesh.name = 'Context lane markings'; group.add(lineMesh);

  // --- Buildings on plots -----------------------------------------------------
  const { facades, roofTex } = makeFacadeTextures();
  const facadeMats = facades.map((f, i) => new THREE.MeshStandardMaterial({ name: `Context facades ${i}`, map: f.facade, emissiveMap: f.emissive, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.75, color: 0xffffff }));
  const roofMat = new THREE.MeshStandardMaterial({ name: 'Context roofs', map: roofTex, roughness: 0.95, color: 0xd8d6ce });
  const sideGeos = [[], [], [], []], roofGeos = [];
  const buildings = [];
  function building(x, z, w, d, floors, style) {
    const h = floors * 3.15 + 0.6;
    const hx = w / 2, hz = d / 2;
    // Four side quads listed clockwise from above; each faces outward.
    const faces = [[[-hx, hz], [hx, hz]], [[hx, hz], [hx, -hz]], [[hx, -hz], [-hx, -hz]], [[-hx, -hz], [-hx, hz]]];
    for (const [[ax, az], [bx, bz]] of faces) {
      const len = Math.hypot(bx - ax, bz - az);
      const g = new THREE.PlaneGeometry(len, h, 1, 1);
      g.rotateY(Math.atan2(-(bz - az), bx - ax));
      g.translate((ax + bx) / 2 + x, h / 2, (az + bz) / 2 + z);
      const uv = g.attributes.uv; const modules = Math.max(1, Math.round(len / 3.4));
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * modules / 2, uv.getY(k) * floors / 8);
      sideGeos[style].push(g);
    }
    const r = new THREE.PlaneGeometry(w, d).toNonIndexed(); r.rotateX(-Math.PI / 2); r.translate(x, h, z);
    const ruv = r.attributes.uv; for (let k = 0; k < ruv.count; k++) ruv.setXY(k, ruv.getX(k) * w / 8, ruv.getY(k) * d / 8);
    roofGeos.push(r);
    const p = new THREE.BoxGeometry(w + 0.3, 0.9, d + 0.3).toNonIndexed(); p.translate(x, h + 0.3, z); roofGeos.push(p);
    const t = new THREE.BoxGeometry(3.2, 2.4, 3.2).toNonIndexed(); t.translate(x + (rnd() - 0.5) * w * 0.4, h + 1.2, z + (rnd() - 0.5) * d * 0.4); roofGeos.push(t);
    buildings.push({ x, z, w, d, h });
  }
  // Plot rows between the roads. Purbachal plots are generous: 5–8 storey
  // apartment blocks near the site, taller 12–18 storey slabs further out.
  function plotRow(zCentre, depth, xFrom, xTo, tall = false) {
    for (let x = xFrom; x < xTo; x += 48 + rnd() * 70) {
      if (rnd() < 0.42) continue; // Purbachal is still sparsely built: leave many plots open
      const w = 14 + rnd() * 12, d = Math.min(depth - 10, 14 + rnd() * 14);
      const bx = x + w / 2, bz = zCentre + (rnd() - 0.5) * (depth - d - 12);
      if (isWater(bx - w / 2, bz - d / 2) || isWater(bx + w / 2, bz + d / 2) || inSite(bx, bz)) continue;
      if (Math.hypot(bx, bz + 23) < 420 && rnd() < 0.7) continue; // keep breathing room around the site
      const floors = tall ? (rnd() < 0.35 ? 9 + Math.floor(rnd() * 8) : 4 + Math.floor(rnd() * 4)) : 3 + Math.floor(rnd() * 5);
      building(bx, bz, w, d, floors, Math.floor(rnd() * 4));
    }
  }
  const rows = [];
  for (let i = 0; i < ewZ.length; i++) {
    const z = ewZ[i];
    for (const dz of [-60, 60]) rows.push({ z: z + dz, depth: 90, tall: Math.abs(z) > 800 });
  }
  for (const row of rows) for (const [a, b] of [[-2250, -400], [-280, 280], [400, 2250]]) plotRow(row.z, row.depth, a, b, row.tall);
  // Far shore across the lake: a continuous frontage of mid-rise blocks.
  for (let x = -1800; x < 1800; x += 110 + rnd() * 120) { const w = 24 + rnd() * 20, d = 16 + rnd() * 12; if (isWater(x, 500) || rnd() < 0.3) continue; building(x, 520 + rnd() * 60, w, d, 4 + Math.floor(rnd() * 7), Math.floor(rnd() * 4)); }
  sideGeos.forEach((geos, i) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos, false), facadeMats[i]); m.receiveShadow = true; m.name = `Context building facades ${i}`; group.add(m); geos.forEach(g => g.dispose()); });
  const roofMesh = new THREE.Mesh(mergeGeometries(roofGeos, false), roofMat); roofMesh.name = 'Context building roofs'; group.add(roofMesh);
  roofGeos.forEach(g => g.dispose());

  // --- Distant skyline (Dhaka toward the south-west) --------------------------
  const skylineMat = new THREE.MeshStandardMaterial({ name: 'Distant skyline', color: 0x7f8b96, roughness: 0.9, emissive: 0xffd2a0, emissiveIntensity: 0 });
  const skyGeos = [];
  for (let i = 0; i < 90; i++) {
    const a = THREE.MathUtils.degToRad(190 + rnd() * 120), r = 1700 + rnd() * 900;
    const x = Math.cos(a) * r, z = -Math.sin(a) * r;
    const w = 25 + rnd() * 40, h = 40 + rnd() * 120;
    const g = new THREE.BoxGeometry(w, h, 20 + rnd() * 30).toNonIndexed(); g.translate(x, h / 2, z); skyGeos.push(g);
  }
  const skyline = new THREE.Mesh(mergeGeometries(skyGeos, false), skylineMat); skyline.name = 'Distant skyline'; group.add(skyline);

  // Tree belts along canals and in plot gaps.
  for (const w of WATER) {
    if (w.name === 'Lake basin') continue;
    const horizontal = (w.x1 - w.x0) > (w.z1 - w.z0);
    const len = horizontal ? w.x1 - w.x0 : w.z1 - w.z0;
    for (let t = 0; t < len; t += 9 + rnd() * 6) for (const side of [-1, 1]) {
      const x = horizontal ? w.x0 + t : (side < 0 ? w.x0 - 7 : w.x1 + 7), z = horizontal ? (side < 0 ? w.z0 - 7 : w.z1 + 7) : w.z0 + t;
      if (isWater(x, z) || inSite(x, z)) continue;
      treeLinePlacements.push({ x, y: 0, z, height: 8 + rnd() * 5 });
    }
  }
  // Lake far shore tree line and woodland clumps between buildings.
  for (let x = -2000; x < 2000; x += 7 + rnd() * 6) treeLinePlacements.push({ x, y: 0, z: 478 + rnd() * 14, height: 7 + rnd() * 5 });
  for (let i = 0; i < 2600; i++) {
    const x = (rnd() - 0.5) * 4000, z = -2200 + rnd() * 2100;
    if (isWater(x, z) || inSite(x, z) || Math.hypot(x, z + 23) < 240) continue;
    if (buildings.some(b => Math.abs(b.x - x) < b.w / 2 + 4 && Math.abs(b.z - z) < b.d / 2 + 4)) continue;
    if (roads.some(r => x > r.x0 - 3 && x < r.x1 + 3 && z > r.z0 - 3 && z < r.z1 + 3)) continue;
    treeLinePlacements.push({ x, y: 0, z, height: 6.5 + rnd() * 6 });
  }
  // Wooded margins immediately east and west of the plot (as in the site plan).
  for (let z = -115; z < 92; z += 5 + rnd() * 7) for (const side of [-1, 1]) for (const off of [111, 122, 134]) { if (rnd() < 0.3) continue; treeLinePlacements.push({ x: side * (off + (rnd() - 0.5) * 9), y: 0, z: z + (rnd() - 0.5) * 4, height: 6.5 + rnd() * 6 }); }

  // --- Sailing boats ----------------------------------------------------------
  const boats = createBoats();
  group.add(boats.group);

  function applyTextures({ grass, asphalt } = {}) {
    if (grass?.map) { landMaterial.map = grass.map; landMaterial.normalMap = grass.normalMap; landMaterial.roughnessMap = grass.roughnessMap; landMaterial.normalScale.set(0.45, 0.45); landMaterial.color.setHex(0xc3d3a8); landMaterial.needsUpdate = true; }
    if (asphalt?.map) { asphalt_.map = asphalt.map; asphalt_.normalMap = asphalt.normalMap; asphalt_.roughnessMap = asphalt.roughnessMap; asphalt_.color.setHex(0xb4b7b6); asphalt_.needsUpdate = true; }
  }
  function setNight(level) {
    for (const m of facadeMats) m.emissiveIntensity = level * 1.1;
    skylineMat.emissiveIntensity = level * 0.5;
  }
  function update(dt) { boats.update(dt); }
  // Impostors are flat cards: keep them away from eye-level cameras near the plot.
  const keptPlacements = treeLinePlacements.filter(p => Math.hypot(p.x, p.z + 23) > 215 || p.z > 300);
  treeLinePlacements.length = 0; treeLinePlacements.push(...keptPlacements);
  return { group, treeLinePlacements, buildings, update, setNight, applyTextures };
}

function makeFacadeTextures() {
  const palettes = [['#b9ae9c', '#8f8470'], ['#9ea3a2', '#6f7877'], ['#c4ad93', '#9a8064'], ['#a8aeb2', '#6b7579']];
  const facades = palettes.map((palette, s) => {
    // One style per texture: 2 modules wide (256 px = 6.8 m), 8 floors tall (1024 px).
    const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const ctx = c.getContext('2d');
    const e = document.createElement('canvas'); e.width = 256; e.height = 1024; const ectx = e.getContext('2d');
    ectx.fillStyle = '#000'; ectx.fillRect(0, 0, 256, 1024);
    ctx.fillStyle = palette[0]; ctx.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 3000; i++) { ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * 256, Math.random() * 1024, 3, 3); }
    for (let f = 0; f < 8; f++) {
      const y0 = (7 - f) * 128;
      ctx.fillStyle = palette[1]; ctx.fillRect(0, y0 + 118, 256, 10);
      for (let m = 0; m < 2; m++) {
        const mx = m * 128;
        const balcony = (s + m + f) % 3 === 0;
        ctx.fillStyle = '#2b3a44'; ctx.fillRect(mx + 22, y0 + 20, 84, 70);
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(mx + 22, y0 + 20, 84, 6);
        ctx.fillStyle = '#b9c8cf'; ctx.fillRect(mx + 63, y0 + 20, 3, 70);
        if (balcony) { ctx.fillStyle = palette[1]; ctx.fillRect(mx + 8, y0 + 86, 112, 8); ctx.fillStyle = 'rgba(40,50,60,.55)'; for (let b = 0; b < 10; b++) ctx.fillRect(mx + 10 + b * 11, y0 + 60, 2, 28); }
        if ((s * 7 + m * 3 + f * 5) % 4 === 0) { ctx.fillStyle = '#d8d8d2'; ctx.fillRect(mx + 100, y0 + 70, 18, 16); ctx.fillStyle = '#6a6a66'; ctx.fillRect(mx + 103, y0 + 73, 12, 10); }
        const lit = Math.sin(s * 12.9 + m * 78.2 + f * 37.7) > 0.72;
        if (lit) { ectx.fillStyle = `rgb(${200 + Math.floor(Math.random() * 55)},${150 + Math.floor(Math.random() * 60)},${80 + Math.floor(Math.random() * 60)})`; ectx.fillRect(mx + 24, y0 + 22, 80, 66); }
      }
    }
    const facade = new THREE.CanvasTexture(c); facade.colorSpace = THREE.SRGBColorSpace; facade.wrapS = facade.wrapT = THREE.RepeatWrapping; facade.anisotropy = 8;
    const emissive = new THREE.CanvasTexture(e); emissive.colorSpace = THREE.SRGBColorSpace; emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    return { facade, emissive };
  });
  const r = document.createElement('canvas'); r.width = r.height = 256; const rctx = r.getContext('2d'); rctx.fillStyle = '#bdbab0'; rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { rctx.fillStyle = `rgba(${60 + Math.random() * 60},${60 + Math.random() * 60},${55 + Math.random() * 50},.12)`; rctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const roofTex = new THREE.CanvasTexture(r); roofTex.colorSpace = THREE.SRGBColorSpace; roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  return { facades, roofTex };
}

function createBoats() {
  const group = new THREE.Group(); group.name = 'Sailing boats';
  const hullMat = new THREE.MeshStandardMaterial({ name: 'Boat hull', color: 0xf2efe6, roughness: 0.5 });
  const sailMat = new THREE.MeshStandardMaterial({ name: 'Boat sail', color: 0xfaf7ef, roughness: 0.9, side: THREE.DoubleSide });
  const items = [];
  function boat(len = 7) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(len * 0.11, len * 0.7, 4, 10), hullMat); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.55); hull.position.y = 0.1; b.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, len * 1.3, 6), hullMat); mast.position.set(len * 0.05, len * 0.65, 0); b.add(mast);
    const sail = new THREE.Mesh(new THREE.BufferGeometry(), sailMat);
    const pts = [0, 0.4, 0, 0, len * 1.2, 0, -len * 0.55, 0.5, 0];
    sail.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); sail.geometry.computeVertexNormals(); sail.position.set(len * 0.05, 0.2, 0.05); b.add(sail);
    const jib = new THREE.Mesh(new THREE.BufferGeometry(), sailMat);
    jib.geometry.setAttribute('position', new THREE.Float32BufferAttribute([len * 0.08, 0.5, 0, len * 0.08, len * 1.05, 0, len * 0.5, 0.5, 0], 3)); jib.geometry.computeVertexNormals(); jib.position.set(len * 0.05, 0.2, -0.05); b.add(jib);
    b.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return b;
  }
  const paths = [
    new THREE.CatmullRomCurve3([[-120, 0, 190], [60, 0, 150], [240, 0, 230], [120, 0, 360], [-160, 0, 330]].map(p => new THREE.Vector3(...p)), true, 'centripetal'),
    new THREE.CatmullRomCurve3([[400, 0, 160], [700, 0, 260], [520, 0, 400], [300, 0, 300]].map(p => new THREE.Vector3(...p)), true, 'centripetal'),
  ];
  paths.forEach((path, i) => { const b = boat(7 + i * 2); group.add(b); items.push({ b, path, t: i * 0.37, speed: 0.012 / (i + 1) }); });
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    group,
    update(dt) {
      for (const it of items) {
        if (!reduced) it.t = (it.t + dt * it.speed) % 1;
        const p = it.path.getPointAt(it.t), tan = it.path.getTangentAt(it.t);
        it.b.position.set(p.x, -0.2 + Math.sin(performance.now() * 0.0012 + it.t * 30) * 0.08, p.z);
        it.b.rotation.set(Math.sin(performance.now() * 0.0009) * 0.04, Math.atan2(tan.x, tan.z) - Math.PI / 2, Math.sin(performance.now() * 0.0007 + 1) * 0.08);
      }
    },
  };
}
