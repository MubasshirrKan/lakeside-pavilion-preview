import * as THREE from 'three';
import { Builder, boxUV } from './interiors-kit.js';
import { carpetTileCanvas } from './interiors-materials.js';
import * as F from './interiors-furniture.js';

// Seven furnished room studies. Every room is authored in a local frame:
// floor at y = 0, glazing on +z (the lake side), back wall on -z, entry door on
// one of the side walls. Camera/tour/hotspot data here is room-local and is
// converted to world space by createInteriors().

const PI = Math.PI, H = 3.4;

function extendMaterials(M) {
  if (M.console) return M;
  const std = (name, opts, ud = {}) => { const m = new THREE.MeshStandardMaterial({ name, ...opts }); Object.assign(m.userData, ud); return m; };
  const consoleTex = F.consoleTexture();
  M.console = std('Equipment console screen', { color: 0xffffff, map: consoleTex, emissive: 0xffffff, emissiveMap: consoleTex, emissiveIntensity: .8, roughness: .3 });
  M.screen = std('Dark glass screen', { color: 0x11161b, roughness: .15, metalness: .2, emissive: 0x1c2a3a, emissiveIntensity: .5 });
  M.coveBlue = std('Cool LED cove', { color: 0xdbe9ff, emissive: 0x9ec3ff, emissiveIntensity: .9, roughness: .5 });
  M.carpetGrey = std('Grey carpet tiles', { color: 0xffffff, roughness: 1, map: carpetTileCanvas() }, { uvScale: 1 });
  M.yogaMat = std('Yoga mat', { color: 0x3d5a66, roughness: .95 });
  M.doorOak = std('Flush oak door', { color: 0xffffff, roughness: .5, map: M.walnut.map }, { uvScale: 1 });
  return M;
}

function startRoom(ctx, name, w, d, floor, { ceiling = ctx.M.ceiling, door = 'left', doorZ = -d / 2 + 1.6 } = {}) {
  const { M } = ctx, g = new THREE.Group(); g.name = `${name} furnished interior`; ctx.rooms[name] = g; ctx.root.add(g);
  const b = new Builder(g), wall = {}, anim = { belts: [], cranks: [], fans: [], curtains: [], screens: [], lights: [] };
  ctx.anim[name] = anim;
  b.box(w, .14, d, 0, -.07, 0, floor);
  const specs = [['back', w, H, .16, 0, H / 2, -d / 2, M.plaster], ['left', .16, H, d, -w / 2, H / 2, 0, M.plaster], ['right', .16, H, d, w / 2, H / 2, 0, M.plaster], ['ceiling', w, .14, d, 0, H + .07, 0, ceiling]];
  for (const [side, ww, hh, dd, x, y, z, mat] of specs) {
    const geo = boxUV(new THREE.BoxGeometry(ww, hh, dd).toNonIndexed(), mat.userData.uvScale || 1);
    const mesh = new THREE.Mesh(geo, mat); mesh.name = `${name} ${side} cutaway wall`; mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    ctx.shells.push({ mesh, room: g, side, w, d });
    wall[side] = new Builder(mesh, null, mesh.position);
  }
  // skirting + door on the chosen side wall (both hide with their wall)
  wall.back.box(w - .16, .1, .02, 0, .05, -d / 2 + .09, M.walnut);
  wall.left.box(.02, .1, d - .16, -w / 2 + .09, .05, 0, M.walnut);
  wall.right.box(.02, .1, d - .16, w / 2 - .09, .05, 0, M.walnut);
  if (door) {
    const s = door === 'left' ? -1 : 1, wb = wall[door], x = s * (w / 2 - .08);
    wb.box(.04, 2.2, 1.1, x - s * .01, 1.1, doorZ, M.walnut);
    wb.box(.03, 2.1, .92, x - s * .03, 1.05, doorZ, M.doorOak);
    wb.box(.03, .03, .3, x - s * .07, 1.02, doorZ + .3, M.brass);
  }
  // glazing on +z
  const n = Math.max(1, Math.round(w / 2)), pw = w / n;
  for (let i = 0; i <= n; i++) b.box(.07, H, .12, -w / 2 + i * pw, H / 2, d / 2, M.bronze);
  for (let i = 0; i < n; i++) b.box(pw - .07, H - .12, .016, -w / 2 + pw * (i + .5), H / 2, d / 2, M.glass);
  b.box(w, .06, .14, 0, .03, d / 2, M.bronze); b.box(w, .14, .16, 0, H - .07, d / 2, M.bronze);
  // perimeter bulkhead with cove light (attached to the ceiling shell)
  const cb = wall.ceiling, bw = .75, bh = .32;
  cb.box(w - .16, bh, bw, 0, H - bh / 2, -d / 2 + .08 + bw / 2, M.ceiling);
  cb.box(bw, bh, d - .16 - bw, -w / 2 + .08 + bw / 2, H - bh / 2, bw / 2, M.ceiling);
  cb.box(bw, bh, d - .16 - bw, w / 2 - .08 - bw / 2, H - bh / 2, bw / 2, M.ceiling);
  cb.box(w - .16 - 2 * bw, .025, .03, 0, H - bh + .02, -d / 2 + .08 + bw + .015, M.cove);
  cb.box(.03, .025, d - .16 - bw, -w / 2 + .08 + bw + .015, H - bh + .02, bw / 2, M.cove);
  cb.box(.03, .025, d - .16 - bw, w / 2 - .08 - bw - .015, H - bh + .02, bw / 2, M.cove);
  const hemi = new THREE.HemisphereLight(0xfff2e0, 0x6b6253, 1.1); hemi.name = `${name} fill`; g.add(hemi);
  const R = { ctx, M, g, b, wall, w, d, name, anim, bw, bh };
  R.light = (x, y, z, intensity = 14, distance = 12, color = 0xffe3c0) => { const l = new THREE.PointLight(color, intensity, distance, 2); l.position.set(x, y, z); l.name = `${name} lamp`; g.add(l); anim.lights.push(l); return l; };
  R.downlights = (xs, zs, r = .07) => { for (const x of xs) for (const z of zs) F.downlight(cb, M, x, H, z, r); };
  R.finish = () => { b.finish(`${name} `); for (const k in wall) wall[k].finish(`${name} ${k} `); g.visible = false; };
  return R;
}

const seat = (x, z, rotation, extra = {}) => ({ x, y: 0, z, rotation, pose: 'sit', variant: 'auto', seat: .46, ...extra });

// ------------------------------------------------------------------ GYM
function gym(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'gym', 17, 11, M.parquet, { door: 'left', doorZ: -2 }), { b, wall, anim } = R;
  const treadX = [-6.4, -4.8, -3.2, -1.6, 0], bikeX = [3.0, 4.4, 5.8];
  for (const x of treadX) b.sub(x, 0, 3.0, 0, c => F.treadmill(c, M, anim));
  for (const x of bikeX) b.sub(x, 0, 3.0, 0, c => F.spinBike(c, M, anim));
  b.sub(2.2, 0, -4.9, 0, c => F.dumbbellRack(c, M, { pairs: 7 }));
  wall.back.box(7.4, 1.7, .03, 2.2, 1.95, -5.405, M.mirror); wall.back.box(7.5, .04, .04, 2.2, 2.82, -5.4, M.bronze); wall.back.box(7.5, .04, .04, 2.2, 1.08, -5.4, M.bronze);
  b.sub(-3.6, 0, -3.2, 0, c => F.benchPress(c, M));
  for (let i = 0; i < 4; i++) F.kettlebell(b, M, -6.9 + i * .3, -5.05, .07 + i * .012);
  b.sub(-8.0, 0, -4.6, PI / 2, c => F.towelShelf(c, M));
  b.sub(8.0, 0, -4.6, -PI / 2, c => F.waterCooler(c, M));
  b.box(2.0, .012, 1.4, -6.2, .006, -1.2, M.yogaMat, 0, .004); b.box(2.0, .012, 1.4, -6.2, .006, .5, M.yogaMat, .03, .004);
  b.cyl(.08, .6, -7.9, .08, -3.5, M.teal, .08, 12, 0, PI / 2); b.cyl(.08, .6, -7.9, .08, -3.2, M.rust, .08, 12, 0, PI / 2);
  for (const x of [-7.9, 7.9]) b.sub(x, 0, 4.6, 0, c => F.plant(c, M, { h: 2.2, kind: 'palm', scale: 1.2, seed: x > 0 ? 5 : 9 }));
  b.sub(7.9, 0, -1, 0, c => F.plant(c, M, { h: 1.6, kind: 'ficus', seed: 4 }));
  const sign = new THREE.MeshStandardMaterial({ name: 'Gym signage', map: F.signTexture('LAKESIDE FITNESS', { bg: '#182424', sub: 'TOP PODIUM FLOOR · 24 HOURS' }), roughness: .6 });
  wall.back.box(3.6, .9, .03, -4.2, 2.3, -5.405, sign);
  wall.back.box(.5, .5, .03, -7.4, 2.3, -5.405, M.black); wall.back.cyl(.22, .01, -7.4, 2.3, -5.385, M.porcelain, .22, 24, PI / 2);
  // ceiling: linear light troughs across the field
  for (const z of [-2.6, 0.2, 3.0]) { wall.ceiling.box(13, .06, .16, -.5, H - .02, z, M.black); wall.ceiling.box(12.8, .012, .1, -.5, H - .052, z, M.downlight); }
  R.downlights([-7.2, -3.6, 0, 3.6, 7.2], [-4.9, 4.9]);
  R.light(-3, 2.9, 1.2, 10, 11); R.light(4, 2.9, -2, 10, 11);
  R.finish();
  const people = [];
  treadX.forEach((x, i) => people.push({ x, y: .18, z: 2.85, rotation: 0, pose: 'run', variant: 'gym', speed: 1 + i * .08 }));
  bikeX.forEach(x => people.push({ x, y: 0, z: 2.7, rotation: 0, pose: 'cycle', variant: 'gym', seat: .95 }));
  people.push({ x: 2.6, y: 0, z: -4.1, rotation: PI, pose: 'lift', variant: 'gym' }, { x: -5.3, y: 0, z: -3.2, rotation: PI / 2, pose: 'lift', variant: 'gym' }, { x: 7.3, y: 0, z: -4.2, rotation: -PI / 2 - .4, pose: 'idle', variant: 'gym' });
  return {
    title: 'The lake-view gym.', floor: 'Top podium floor',
    view: { position: [-7.4, 1.6, -4.2], target: [1.5, 1.0, 2.6] },
    tour: [
      { position: [-7.4, 1.55, -4.3], target: [0, 1.2, 1], duration: 5, label: 'Entrance and stretch zone' },
      { position: [-4.0, 1.55, -1.0], target: [-3.2, 1.1, 3.0], duration: 5, label: 'Treadmill row facing the lake' },
      { position: [1.4, 1.55, 0.2], target: [4.6, 1.0, 3.0], duration: 4, label: 'Spin studio' },
      { position: [5.6, 1.55, -2.4], target: [2.2, 1.3, -4.9], duration: 4, label: 'Free weights and mirror wall' },
      { position: [0.8, 1.55, 0.6], target: [0.8, 1.2, 9], duration: 6, label: 'The lake from the running line' }
    ],
    hotspots: [
      { position: [-3.2, 1.35, 3.0], label: 'Treadmill row', text: 'Five treadmills face the glazing so every run looks over the lake.' },
      { position: [4.4, 1.1, 3.0], label: 'Spin studio', text: 'Three indoor bikes with wrap-around views of the Purbachal waterfront.' },
      { position: [2.2, 1.0, -4.9], label: 'Free weights', text: 'A seven-pair dumbbell rack under a full-height mirror wall.' },
      { position: [-3.6, 1.2, -3.2], label: 'Bench press', text: 'Olympic bar and bench, set on the herringbone oak floor.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ RESTAURANT
function restaurant(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'restaurant', 18, 12, M.tiles, { door: 'right', doorZ: -2.2 }), { b, wall } = R;
  const tables = [], fabrics = [M.olive, M.rust, M.sand, M.olive];
  const people = [];
  for (const x of [-6.3, -2.1, 2.1, 6.3]) for (const z of [3.1, -0.8]) {
    tables.push([x, z]);
    b.sub(x, 0, z, 0, c => {
      F.roundTable(c, M, { r: .75 });
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; c.sub(Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2, a + PI, cc => F.diningChair(cc, M, { seat: fabrics[(i + (x > 0 ? 1 : 0)) % 4] })); c.sub(Math.sin(a) * .5, .77, Math.cos(a) * .5, a, cc => F.placeSetting(cc, M)); }
      c.sub(0, .77, 0, 0, cc => F.tableCentre(cc, M));
    });
    F.pendant(b, M, x, H, z, { drop: 1.2, style: 'cone' });
    const n = (x + z) % 3 === 0 ? 2 : 3;
    for (let i = 0; i < n; i++) { const a = i * PI / 2 + (x > 0 ? PI / 2 : 0); people.push(seat(x + Math.sin(a) * 1.08, z + Math.cos(a) * 1.08, a + PI, { pose: 'dine' })); }
  }
  // banquette along the left wall with square two-tops
  b.box(.6, .45, 6.4, -8.4, .225, -1.0, M.walnut, 0, .01); b.box(.56, .1, 6.3, -8.4, .5, -1.0, M.leatherOlive, 0, .04); b.box(.14, .8, 6.3, -8.62, .85, -1.0, M.leatherOlive, 0, .04);
  for (const z of [-3.2, -1.0, 1.2]) {
    b.sub(-7.6, 0, z, 0, c => { F.squareTable(c, M, { w: .8, d: .8, cloth: true }); c.sub(0, .79, 0, -PI / 2, cc => F.placeSetting(cc, M)); c.sub(0, .79, 0, PI / 2, cc => F.placeSetting(cc, M)); c.sub(0, .79, 0, 0, cc => F.tableCentre(cc, M, { card: false })); });
    b.sub(-6.65, 0, z, -PI / 2, c => F.diningChair(c, M, { seat: M.rust }));
    F.pendant(b, M, -7.6, H, z, { drop: 1.3, style: 'globe' });
    people.push(seat(-8.2, z, PI / 2, { pose: 'dine' }), seat(-6.75, z, -PI / 2, { pose: 'dine' }));
  }
  // servery bar and back bar
  b.box(7.6, 1.05, .8, 1.5, .525, -4.9, M.walnut, 0, .01); b.box(7.7, .05, .9, 1.5, 1.075, -4.9, M.marbleTop); b.box(7.2, .02, .03, 1.5, .08, -4.49, M.cove);
  for (let x = -1.9; x < 5.2; x += .55) b.box(.012, .9, .02, x, .55, -4.49, M.brass);
  for (const x of [-1, .6, 2.2]) { b.box(.7, .03, .45, x, 1.115, -4.9, M.steel); b.sphere(.24, x, 1.13, -4.9, M.steel, 1, .55, .8, 20); b.sphere(.025, x, 1.27, -4.9, M.black); }
  b.sub(3.9, 1.1, -4.95, 0, c => F.espressoMachine(c, M));
  for (const x of [-0.4, 1.5, 3.4]) F.pendant(b, M, x, H, -4.4, { drop: 1.15, style: 'globe' });
  wall.back.box(7.6, 2.4, .05, 1.5, 1.6, -5.9, M.walnut);
  for (let i = 0; i < 3; i++) { wall.back.box(7.2, .03, .25, 1.5, 1.3 + i * .55, -5.78, M.oak); wall.back.box(7.0, .02, .03, 1.5, 1.33 + i * .55, -5.67, M.cove); for (let k = 0; k < 16; k++) { const x = -1.8 + k * .44, m = [M.amber, M.greenGlass, M.clearBottle][(k + i) % 3]; wall.back.cyl(.04, .28, x, 1.47 + i * .55, -5.78, m, .036, 12); wall.back.cyl(.012, .06, x, 1.63 + i * .55, -5.78, M.black, .012, 8); } }
  const sign = new THREE.MeshStandardMaterial({ name: 'Restaurant signage', map: F.signTexture('THE LAKE TABLE', { bg: '#2a2320', sub: 'ALL-DAY DINING · FIRST FLOOR' }), roughness: .6 });
  wall.back.box(3.4, .85, .03, -6.4, 2.35, -5.905, sign);
  for (const x of [-.5, 1.2, 2.9]) b.sub(x, 0, -4.1, 0, c => F.stool(c, M, { h: .72 }));
  // host stand and planters
  b.sub(7.8, 0, -3.2, -PI / 2, c => { c.box(.5, 1.1, .4, 0, .55, 0, M.walnut, 0, .01); c.box(.56, .04, .46, 0, 1.12, 0, M.oak, 0, 0, -.2); c.box(.3, .2, .005, 0, 1.17, 0, M.paper, 0, 0, -.2); F.tableLamp(c, M, 0, 1.13, -.15, { h: .4, r: .12 }); });
  for (const [x, z] of [[-4.6, -4.2], [6.8, -4.2]]) { b.box(1.6, .5, .55, x, .25, z, M.stonePot, 0, .01); b.box(1.5, .02, .45, x, .49, z, M.soil); b.sub(x - .4, .35, z, 0, c => F.plant(c, M, { h: 1.1, kind: 'ficus', scale: .6, seed: 12, pot: M.soil })); b.sub(x + .4, .35, z, 0, c => F.plant(c, M, { h: 1.0, kind: 'ficus', scale: .6, seed: 13, pot: M.soil })); }
  for (const x of [-8.3, 8.3]) b.sub(x, 0, 5.0, 0, c => F.plant(c, M, { h: 2.3, kind: 'palm', scale: 1.2, seed: x > 0 ? 21 : 22 }));
  // ceiling: oak slats across the field
  for (let x = -7.7; x <= 7.7; x += .22) wall.ceiling.box(.045, .09, 9.6, x, H - .045, .3, M.oak);
  R.downlights([-6.3, -2.1, 2.1, 6.3], [-5.5, 5.5]);
  R.light(-4, 2.8, 1.2, 9, 11); R.light(4, 2.8, 1.2, 9, 11); R.light(1.5, 2.8, -4.2, 7, 8);
  R.finish();
  people.push({ x: 4.2, y: 0, z: -3, rotation: 0, pose: 'waiter', variant: 'staff', path: [[4.2, 0, -3.2], [4.2, 0, 1.2], [0, 0, 1.2], [-4.2, 0, 1.2], [-4.2, 0, -2.9], [0, 0, -3.3]] });
  return {
    title: 'A table by the water.', floor: 'First floor',
    view: { position: [7.2, 1.6, -3.2], target: [-1.5, 1.0, 2.8] },
    tour: [
      { position: [7.6, 1.55, -2.4], target: [0, 1.1, -.5], duration: 4, label: 'Arrival past the host stand' },
      { position: [4.2, 1.55, -2.6], target: [1.5, 1.1, -5.2], duration: 4, label: 'The servery bar' },
      { position: [0, 1.55, -2.4], target: [-4.5, 1.0, 3.0], duration: 5, label: 'Linen-dressed tables' },
      { position: [-4.2, 1.55, 1.3], target: [-7.8, 1.0, -1.0], duration: 4, label: 'Banquette along the wall' },
      { position: [0, 1.55, 1.2], target: [0, 1.1, 9], duration: 6, label: 'Tables at the water' }
    ],
    hotspots: [
      { position: [2.1, 1.0, 3.1], label: 'Window tables', text: 'Linen-dressed rounds for four, each one metre from the glass.' },
      { position: [1.5, 1.35, -4.9], label: 'Servery bar', text: 'Marble-topped bar with a backlit bottle wall and warming stations.' },
      { position: [-7.9, 1.0, -1.0], label: 'Banquette', text: 'Olive leather banquette seating with intimate two-tops.' },
      { position: [-2.1, 2.3, -0.8], label: 'Pendant lighting', text: 'Cone pendants warm up at dusk over every table.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ COFFEE SHOP
function coffee(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'coffee', 14, 10, M.tilesWarm, { door: 'right', doorZ: -3.0 }), { b, wall, anim } = R;
  // counter along the back
  b.sub(1.5, 0, -3.6, 0, c => {
    c.box(4.4, .98, .7, 0, .49, 0, M.oak, 0, .01); c.box(4.5, .05, .8, 0, 1.0, 0, M.marbleTop); c.box(4.2, .02, .03, 0, .08, .36, M.cove);
    for (let x = -2.0; x < 2.2; x += .11) c.box(.04, .9, .03, x, .52, .36, M.walnut);
    c.sub(-1.3, 1.03, 0, 0, cc => F.pastryCase(cc, M, { w: 1.3 }));
    c.sub(.9, 1.03, -.05, 0, cc => F.espressoMachine(cc, M)); c.sub(1.75, 1.03, -.05, 0, cc => F.grinder(cc, M));
    c.box(.3, .22, .02, -.2, 1.16, .1, M.black, .3, .005, -.3); c.box(.27, .19, .006, -.2, 1.16, .112, M.screen, .3, 0, -.3);
    c.box(.3, .16, .2, .1, 1.1, -.2, M.pal0); c.cyl(.06, .12, -.5, 1.09, -.2, M.glassware, .06, 12);
  });
  b.sub(1.5, 0, -4.7, 0, c => F.shelfUnit(c, M, { w: 3.2, shelves: 3, depth: .35, seed: 31, items: 'mixed', body: M.oak }));
  const menu = new THREE.MeshStandardMaterial({ name: 'Coffee menu board', map: F.menuBoardTexture(), roughness: .8 });
  wall.back.box(3.4, 1.0, .03, 1.5, 2.35, -4.905, menu); wall.back.box(3.46, 1.06, .02, 1.5, 2.35, -4.915, M.oak);
  // two-tops with bistro chairs
  const twoTops = [[-4.2, -2.2], [-4.2, .6], [-1.5, .6], [3.6, .1], [5.2, -2.4]];
  for (const [x, z] of twoTops) {
    b.sub(x, 0, z, 0, c => { F.roundTable(c, M, { r: .36, cloth: false, top: M.oak, base: M.black }); c.sub(0, .77, 0, 0, cc => { cc.cyl(.04, .07, 0, .035, 0, M.porcelain, .038, 12); cc.cyl(.04, .07, .15, .035, .08, M.porcelain, .038, 12); cc.box(.1, .14, .004, -.12, .07, -.08, M.paper, .4, 0, .3); F.plant(cc, M, { h: .2, kind: 'succulent', scale: .35, seed: 2, pot: M.terracotta }); }); });
    for (const s of [-1, 1]) b.sub(x + s * .62, 0, z, s > 0 ? -PI / 2 : PI / 2, c => F.bistroChair(c, M, { seat: s > 0 ? M.leather : M.leatherOlive }));
    F.pendant(b, M, x, H, z, { drop: 1.35, style: 'globe' });
  }
  // window bar with stools
  b.box(8, .05, .4, -2, 1.05, 4.4, M.oak, 0, .005); for (const x of [-5.6, -2, 1.6]) b.box(.06, 1.0, .3, x, .5, 4.4, M.bronze);
  const stoolX = [-5, -3.5, -2, -.5, 1];
  for (const x of stoolX) b.sub(x, 0, 3.85, 0, c => F.stool(c, M, { h: .76 }));
  for (const x of [-4.3, -1.3, 1.7]) F.pendant(b, M, x, H, 4.0, { drop: 1.0, style: 'globe' });
  // lounge corner
  F.rug(b, M, 3.4, 3.0, 5.0, 2.6);
  b.sub(6.1, 0, 2.6, -PI / 2, c => F.sofa(c, M, { w: 2.2, fabric: M.olive, cushions: [M.rust, M.sand] }));
  b.sub(4.5, 0, 2.6, 0, c => F.coffeeTable(c, M, { w: 1.0 }));
  b.sub(4.3, 0, 4.0, PI, c => F.armchair(c, M, { fabric: M.rust }));
  b.sub(4.3, 0, 1.2, 0, c => F.armchair(c, M, { fabric: M.sand }));
  // fans, plants, signage
  F.ceilingFan(b, M, anim, -3, H, .4); F.ceilingFan(b, M, anim, 3.2, H, 1.4);
  b.sub(-6.3, 0, -4.3, 0, c => F.plant(c, M, { h: 2.1, kind: 'palm', scale: 1.1, seed: 41 }));
  b.sub(6.3, 0, -4.3, 0, c => F.plant(c, M, { h: 1.7, kind: 'ficus', seed: 42, pot: M.terracotta }));
  b.sub(-6.4, 0, 2.6, 0, c => F.plant(c, M, { h: 1.5, kind: 'ficus', seed: 43, pot: M.terracotta }));
  const sign = new THREE.MeshStandardMaterial({ name: 'Coffee signage', map: F.signTexture('LAKESIDE COFFEE', { bg: '#3b2a22', sub: 'ROASTERY · BAKERY' }), roughness: .6 });
  wall.left.box(.03, .7, 2.8, -6.905, 2.3, -1.0, sign, 0, 0, 0, 0);
  F.framedArt(b, M, -6.93, 1.6, 1.0, { w: 1.1, h: .8, ry: PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Print', map: F.artTexture(5, [190, 30, 40]), roughness: .7 }) });
  R.downlights([-5.6, -2.8, 0, 2.8, 5.6], [-4.4, 4.4]);
  R.light(1.5, 2.6, -3.0, 9, 8); R.light(-2.5, 2.7, 1.5, 8, 10); R.light(4.8, 2.7, 2.4, 6, 7);
  R.finish();
  const people = [
    seat(-4.2 - .62, -2.2, PI / 2), seat(-4.2 + .62, -2.2, -PI / 2, { variant: 'saree' }),
    seat(3.6 - .62, .1, PI / 2, { variant: 'panjabi' }), seat(3.6 + .62, .1, -PI / 2),
    seat(-2, 3.85, 0, { seat: .76, variant: 'shirt' }), seat(6.1, 2.6, -PI / 2, { variant: 'salwar' }),
    { x: .6, y: 0, z: -2.6, rotation: PI, pose: 'idle', variant: 'auto' }, { x: .9, y: 0, z: -1.7, rotation: PI, pose: 'idle', variant: 'auto' },
    { x: 1.5, y: 0, z: -4.2, rotation: 0, pose: 'reception', variant: 'staff' }
  ];
  return {
    title: 'Coffee with a lake view.', floor: 'First floor',
    view: { position: [6.2, 1.6, -1.4], target: [-2.5, 1.0, 2.6] },
    tour: [
      { position: [4.9, 1.55, -1.9], target: [1.0, 1.25, -3.7], duration: 4, label: 'Counter and pastry case' },
      { position: [1.2, 1.55, -1.8], target: [-3.5, 1.0, 1.2], duration: 4, label: 'Tables under the fans' },
      { position: [-2.6, 1.55, -1.4], target: [-4.4, 1.0, .6], duration: 3, label: 'Two-tops' },
      { position: [3.0, 1.55, .9], target: [5.6, .9, 2.8], duration: 4, label: 'Lounge corner' },
      { position: [-2.4, 1.55, 2.0], target: [-1.6, 1.3, 9], duration: 6, label: 'Window bar over the lake' }
    ],
    hotspots: [
      { position: [2.4, 1.5, -3.65], label: 'Espresso bar', text: 'Two-group machine and grinder behind a slatted oak counter.' },
      { position: [0.2, 1.4, -3.6], label: 'Pastry case', text: 'Glass display for pitha, pastries and sandwiches.' },
      { position: [-2.0, 1.15, 4.4], label: 'Window bar', text: 'An eight-metre oak bar with stools facing the water.' },
      { position: [-3.0, 2.9, .4], label: 'Ceiling fans', text: 'Slow walnut fans keep the room comfortable through Dhaka summers.' },
      { position: [5.0, .9, 2.6], label: 'Lounge corner', text: 'Olive sofa and armchairs on a wool rug.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ LOBBY
function lobby(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'lobby', 18, 12, M.marble, { door: 'right', doorZ: -3.5 }), { b, wall } = R;
  b.sub(0, 0, -4.0, 0, c => F.receptionDesk(c, M, { w: 5.2 }));
  // logo wall: stone slab with backlit lettering
  wall.back.box(7.4, 3.2, .06, 0, 1.6, -5.885, M.marbleTop);
  for (const x of [-3.72, 3.72]) wall.back.box(.03, 3.2, .1, x, 1.6, -5.87, M.brass);
  const logo = new THREE.MeshStandardMaterial({ name: 'Lobby logo', map: F.signTexture('LAKESIDE PAVILION', { bg: '#efe6d6', color: '#2a3330', sub: 'PURBACHAL · DHAKA' }), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: .55 });
  logo.emissiveMap = logo.map; logo.emissiveIntensity = .9;
  wall.back.box(4.6, 1.1, .035, 0, 2.3, -5.835, logo); wall.back.box(4.7, 1.2, .02, 0, 2.3, -5.845, M.logoGlow);
  // lift lobby on the left wall
  for (const z of [-2.6, 0.2]) F.liftDoors(wall.left, M, -8.87, z, PI / 2);
  wall.left.box(.03, .5, .9, -8.905, 2.9, -1.2, M.black); wall.left.box(.02, .3, .7, -8.885, 2.9, -1.2, M.logoGlow);
  // seating groups
  for (const sx of [-1, 1]) {
    const x = sx * 4.6;
    F.rug(b, M, 4.0, 3.8, x, 1.6);
    b.sub(x, 0, .4, 0, c => F.sofa(c, M, { w: 2.4, fabric: M.sand, cushions: [M.teal, M.rust] }));
    b.sub(x - 1.1, 0, 3.0, PI, c => F.armchair(c, M, { fabric: M.teal }));
    b.sub(x + 1.1, 0, 3.0, PI, c => F.armchair(c, M, { fabric: M.olive }));
    b.sub(x, 0, 1.7, 0, c => F.coffeeTable(c, M, { w: 1.2 }));
    b.sub(x + sx * 1.9, 0, 1.0, 0, c => F.sideTable(c, M)); F.tableLamp(b, M, x + sx * 1.9, .56, 1.0, { h: .5, r: .15 });
    for (let i = 0; i < 5; i++) { const a = i * 1.3; F.pendant(b, M, x + Math.sin(a) * .5, H, 1.6 + Math.cos(a) * .5, { drop: .9 + i * .18, style: 'globe' }); }
  }
  b.sub(7.6, 0, -3.4, .3, c => F.luggageTrolley(c, M));
  b.sub(0, 0, 1.2, 0, c => { c.cyl(.62, .05, 0, .78, 0, M.marbleTop, .62, 36); c.cyl(.14, .72, 0, .38, 0, M.walnut, .1, 24); c.cyl(.4, .04, 0, .02, 0, M.walnut, .36, 32); c.lathe([[0, 0], [.14, 0], [.2, .18], [.12, .42], [.1, .5], [.15, .56], [0, .56]], 0, .81, 0, M.porcelain, 24); for (let i = 0; i < 14; i++) { const a = i * .9, rr = .18 + (i % 3) * .08, hh = 1.55 + (i % 4) * .12; c.beam([0, 1.3, 0], [Math.sin(a) * rr, hh, Math.cos(a) * rr], .004, M.leavesLight); c.sphere(.03, Math.sin(a) * rr * 1.05, hh + .02, Math.cos(a) * rr * 1.05, [M.pal3, M.porcelain, M.pal4, M.rust][i % 4], 1, .7, 1, 8); c.sphere(.06, Math.sin(a + .4) * rr * .8, hh - .15, Math.cos(a + .4) * rr * .8, M.leaves, 1.4, .3, 1, 7); } });
  b.sub(6.2, 0, -4.6, 0, c => { c.box(1.4, 1.05, .6, 0, .525, 0, M.walnut, 0, .01); c.box(1.46, .04, .66, 0, 1.07, 0, M.marbleTop); c.cyl(.045, .04, .3, 1.11, 0, M.brass, .04, 16); c.sphere(.045, .3, 1.13, 0, M.brass, 1, .8, 1, 12); c.box(.3, .2, .004, -.3, 1.19, 0, M.paper, 0, 0, -.3); });
  for (const x of [-8.2, 8.2]) b.sub(x, 0, 4.9, 0, c => F.plant(c, M, { h: 2.4, kind: 'palm', scale: 1.3, seed: x > 0 ? 51 : 52 }));
  for (const x of [-7.6, 7.6]) b.sub(x, 0, -4.9, 0, c => F.plant(c, M, { h: 1.8, kind: 'ficus', scale: 1.1, seed: x > 0 ? 53 : 54 }));
  b.box(3.0, .45, .6, -5.6, .225, -4.9, M.marbleTop, 0, .01); b.box(2.9, .1, .5, -5.6, .5, -4.9, M.leather, 0, .04);
  F.framedArt(wall.right, M, 8.9, 1.8, 1.5, { w: 2.2, h: 1.3, ry: -PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Lobby art', map: F.artTexture(7, [200, 30, 160]), roughness: .7 }) });
  // coffered ceiling field
  for (const x of [-4.6, 0, 4.6]) for (const z of [-2.4, 1.6]) { wall.ceiling.box(3.8, .14, 3.4, x, H - .07, z, M.ceiling); wall.ceiling.box(3.6, .02, 3.2, x, H - .15, z, M.cove); wall.ceiling.box(3.3, .06, 2.9, x, H - .17, z, M.ceiling); }
  R.downlights([-7, -2.3, 2.3, 7], [-4.8, -.4, 4.6]);
  R.light(0, 2.7, -3.0, 12, 12); R.light(-4.6, 2.6, 1.6, 10, 10); R.light(4.6, 2.6, 1.6, 10, 10);
  R.finish();
  const people = [
    { x: -1.3, y: 0, z: -5.15, rotation: 0, pose: 'reception', variant: 'staff' }, { x: 1.3, y: 0, z: -5.15, rotation: 0, pose: 'reception', variant: 'staff' },
    { x: 1.5, y: 0, z: 4.5, rotation: PI, pose: 'walk', variant: 'auto', path: [[1.5, 0, 4.8], [1.6, 0, -2.6], [-3.5, 0, -2.0], [-7.6, 0, -1.2], [-7.3, 0, 2.6], [-7.3, 0, 4.4], [-1.5, 0, 4.6]] },
    { x: -1.2, y: 0, z: 2.0, rotation: 0, pose: 'walk', variant: 'salwar', path: [[-1.2, 0, 4.6], [-1.0, 0, -2.5], [2.5, 0, -2.6], [7.6, 0, -1.8], [7.6, 0, 3.8], [2.0, 0, 4.6]] },
    { x: 6.0, y: 0, z: -2.2, rotation: PI / 2, pose: 'walk', variant: 'panjabi', path: [[6.0, 0, -2.2], [1.6, 0, -2.4], [1.6, 0, 1.0], [-1.6, 0, 4.4], [3.0, 0, 4.5]] },
    seat(-4.6, .4, 0, { variant: 'saree' }), seat(5.7, 3.0, PI, { variant: 'shirt' })
  ];
  return {
    title: 'Welcome to the pavilion.', floor: 'Ground floor',
    view: { position: [2.6, 1.6, 5.1], target: [-0.6, 1.25, -4.0] },
    tour: [
      { position: [2.2, 1.55, 5.0], target: [-0.4, 1.4, -4.5], duration: 5, label: 'Arrival: reception and the logo wall' },
      { position: [-2.8, 1.55, -1.6], target: [-8.5, 1.3, -1.2], duration: 4, label: 'Lift lobby' },
      { position: [-1.6, 1.55, 3.2], target: [-4.8, .9, 1.4], duration: 4, label: 'Lounge seating' },
      { position: [4.6, 1.55, -2.2], target: [7.6, 1.0, -3.6], duration: 3, label: 'Bell desk and luggage' },
      { position: [2.6, 1.55, 1.0], target: [2.6, 1.2, 9], duration: 6, label: 'Out towards the lake plaza' }
    ],
    hotspots: [
      { position: [0, 1.3, -4.0], label: 'Reception', text: 'Walnut and marble reception desk with a backlit toe-kick.' },
      { position: [0, 2.3, -5.8], label: 'Logo wall', text: 'LAKESIDE PAVILION lettering on a stone feature wall.' },
      { position: [-8.8, 1.3, -1.2], label: 'Lifts', text: 'Brushed-steel lift lobby serving both hotel towers.' },
      { position: [-4.6, .9, 1.6], label: 'Lounge', text: 'Two seating groups under clusters of glass globes.' },
      { position: [7.6, 1.1, -3.4], label: 'Bell desk', text: 'Concierge and luggage service beside the entrance.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ CONFERENCE
function conference(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'conference', 16, 10, M.carpetGrey, { door: 'left', doorZ: 2.4 }), { b, wall, anim } = R;
  b.sub(0, 0, -.4, PI / 2, c => F.conferenceTable(c, M, { l: 5.6, w: 1.6 }));
  const chairs = [];
  for (const z of [-2.6, -1.5, -.4, .7, 1.8]) { chairs.push([-1.15, z, PI / 2]); chairs.push([1.15, z, -PI / 2]); }
  chairs.push([0, 2.55, PI], [0, -3.35, 0]);
  for (const [x, z, ry] of chairs) { b.sub(x, 0, z, ry, c => F.officeChair(c, M)); F.seatKit(b, M, x * .6, z, ry); }
  const screenMat = new THREE.MeshStandardMaterial({ name: 'Conference screen', map: F.projectScreenTexture('LAKESIDE PAVILION', 'Investor briefing · Purbachal, Dhaka'), emissive: 0xffffff, roughness: .25 });
  screenMat.emissiveMap = screenMat.map; screenMat.emissiveIntensity = .75; anim.screens.push({ material: screenMat, base: .75 });
  F.wallScreen(wall.back, M, screenMat, 0, 1.75, -4.88, { w: 3.6, h: 2.0 });
  wall.back.box(6, 2.9, .03, 0, 1.7, -4.905, M.walnut);
  b.sub(7.6, 0, -1.5, -PI / 2, c => F.credenza(c, M, { w: 2.4 }));
  b.sub(2.6, 0, -4.1, 0, c => { c.box(.55, 1.15, .45, 0, .575, 0, M.walnut, 0, .01); c.box(.6, .04, .5, 0, 1.17, 0, M.oak, 0, 0, -.2); c.box(.4, .25, .006, 0, 1.22, 0, M.screen, 0, 0, -.2); });
  for (const x of [-7.3, 7.3]) b.sub(x, 0, 4.2, 0, c => F.plant(c, M, { h: 2.2, kind: 'palm', scale: 1.1, seed: x > 0 ? 61 : 62 }));
  b.sub(-7.3, 0, -4.2, 0, c => F.plant(c, M, { h: 1.6, kind: 'ficus', seed: 63 }));
  F.framedArt(wall.left, M, -7.93, 1.7, -1.0, { w: 1.6, h: 1.0, ry: PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Conference art', map: F.artTexture(9, [210, 40, 20]), roughness: .7 }) });
  F.framedArt(wall.left, M, -7.93, 1.7, 1.2, { w: 1.6, h: 1.0, ry: PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Conference art 2', map: F.artTexture(10, [30, 200, 60]), roughness: .7 }) });
  // central recessed ceiling tray with a cool cove
  wall.ceiling.box(7.4, .14, 4.4, 0, H - .07, -.4, M.ceiling); wall.ceiling.box(7.2, .02, 4.2, 0, H - .15, -.4, M.coveBlue); wall.ceiling.box(6.6, .08, 3.6, 0, H - .18, -.4, M.ceiling);
  for (let i = 0; i < 3; i++) F.pendant(b, M, 0, H - .22, -2.0 + i * 1.6, { drop: .95, style: 'linear' });
  R.downlights([-6.5, -3.5, 3.5, 6.5], [-3.6, 0, 3.6]);
  R.light(0, 2.6, -.4, 11, 10); R.light(5, 2.7, -2, 7, 8);
  R.finish();
  const people = chairs.slice(0, 10).map(([x, z, ry], i) => seat(x, z, ry, { variant: ['shirt', 'saree', 'panjabi', 'salwar', 'auto'][i % 5] }));
  people.push({ x: 1.6, y: 0, z: -3.9, rotation: .4, pose: 'idle', variant: 'shirt' });
  return {
    title: 'Boardroom on the lake.', floor: 'First floor · conference suite',
    view: { position: [6.6, 1.6, 3.9], target: [-1.0, 1.0, -2.4] },
    tour: [
      { position: [6.8, 1.55, 4.0], target: [0, 1.2, -2.0], duration: 5, label: 'Boardroom for twelve' },
      { position: [3.2, 1.55, -3.6], target: [0, 1.7, -5.0], duration: 4, label: 'Presentation wall' },
      { position: [-6.0, 1.55, -1.0], target: [0, 1.0, -.4], duration: 4, label: 'Along the table' },
      { position: [-3.6, 1.55, 1.8], target: [-2.5, 1.0, 9], duration: 6, label: 'Lake-facing glazing' }
    ],
    hotspots: [
      { position: [0, 1.8, -4.85], label: 'Presentation wall', text: 'A 3.6 m display on a walnut feature wall for investor briefings.' },
      { position: [0, .95, -.4], label: 'Boardroom table', text: 'Walnut table for twelve with concealed power and conferencing microphones.' },
      { position: [7.5, 1.0, -1.5], label: 'Credenza', text: 'Coffee service and refreshments for all-day sessions.' },
      { position: [7.3, 1.6, 4.2], label: 'Planting', text: 'Palms frame the glazing towards the lake.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ RETAIL
function retail(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'retail', 12, 9, M.marble, { door: 'right', doorZ: -3.5 }), { b, wall } = R;
  for (const x of [-2.4, 2.4]) b.sub(x, 0, -4.3, 0, c => F.shelfUnit(c, M, { w: 3.6, shelves: 5, depth: .4, seed: x > 0 ? 71 : 72, items: 'mixed' }));
  b.sub(-5.75, 0, -1.6, PI / 2, c => F.shelfUnit(c, M, { w: 3.0, shelves: 4, depth: .4, seed: 73, items: 'bottles', body: M.white }));
  b.sub(-5.55, 0, 2.2, PI / 2, c => F.clothingRail(c, M, { w: 1.9, seed: 74 }));
  b.sub(4.7, 0, -1.2, -PI / 2, c => F.shopCounter(c, M, { w: 1.9 }));
  b.sub(0, 0, -1.8, 0, c => F.displayTable(c, M, { w: 1.8, d: 1.0, seed: 75 }));
  b.sub(-2.5, 0, 1.1, 0, c => F.displayTable(c, M, { w: 1.5, d: .9, seed: 76 }));
  b.sub(2.4, 0, 1.1, 0, c => { c.box(1.5, .45, .9, 0, .225, 0, M.white, 0, .01); c.box(1.6, .04, 1.0, 0, .47, 0, M.oak); for (let i = 0; i < 6; i++) c.box(.22, .28, .22, -.6 + (i % 3) * .6, .63, -.25 + Math.floor(i / 3) * .5, M[['pal1', 'pal3', 'pal2', 'pal4', 'pal6', 'pal5'][i]], .2, .01); c.box(.3, .2, .005, .6, .6, .45, M.paper, 0, 0, -.3); for (let i = 0; i < 6; i++) { const x = -.6 + (i % 3) * .6, z = -.25 + Math.floor(i / 3) * .5; c.box(.23, .03, .03, x, .63, z, M.pal0, .2); c.box(.03, .03, .23, x, .63, z, M.pal0, .2); } });
  F.shoppingBaskets(b, M, 4.3, 3.6);
  // hanging department signs
  const dept = (text) => new THREE.MeshStandardMaterial({ name: `Sign ${text}`, map: F.signTexture(text, { bg: '#f1e9dc', color: '#2b2b2b', size: 120, w: 2048, h: 400 }), roughness: .6 });
  for (const [x, text] of [[-2.4, 'SKINCARE & WELLNESS'], [2.4, 'GIFTS & TEXTILES']]) { wall.ceiling.box(2.2, .42, .04, x, 2.6, -3.3, dept(text)); for (const s of [-1, 1]) wall.ceiling.beam([x + s * .9, H, -3.3], [x + s * .9, 2.81, -3.3], .006, M.black); }
  const brand = new THREE.MeshStandardMaterial({ name: 'Boutique signage', map: F.signTexture('LAKESIDE BOUTIQUE', { bg: '#1f2a2a', sub: 'PHARMACY · GIFTS · ESSENTIALS' }), roughness: .6 });
  wall.right.box(.03, .7, 2.8, 5.905, 2.4, .8, brand);
  for (const z of [-2.2, 1.4]) { wall.ceiling.box(9, .05, .06, 0, H - .03, z, M.black); for (let i = 0; i < 6; i++) { const x = -3.75 + i * 1.5; wall.ceiling.cyl(.045, .16, x, H - .14, z, M.black, .04, 12, .5); wall.ceiling.cyl(.035, .01, x, H - .2, z + .08, M.downlight, .035, 12, .5); } }
  b.sub(5.3, 0, 3.9, 0, c => F.plant(c, M, { h: 1.6, kind: 'ficus', seed: 77, pot: M.terracotta }));
  b.sub(-5.4, 0, 4.0, 0, c => F.plant(c, M, { h: 1.9, kind: 'palm', seed: 78 }));
  R.downlights([-4.5, -1.5, 1.5, 4.5], [-.4, 3.9]);
  R.light(0, 2.7, -1.5, 9, 9); R.light(-3, 2.7, 2, 7, 8);
  R.finish();
  const people = [
    { x: 5.45, y: 0, z: -1.2, rotation: -PI / 2, pose: 'reception', variant: 'staff' },
    { x: -1.6, y: 0, z: -3.3, rotation: PI, pose: 'idle', variant: 'saree' },
    { x: -4.8, y: 0, z: 2.2, rotation: -PI / 2, pose: 'idle', variant: 'salwar' },
    { x: 3.0, y: 0, z: 3.0, rotation: PI, pose: 'walk', variant: 'panjabi', path: [[3.0, 0, 3.2], [1.3, 0, -.6], [1.3, 0, -3.2], [-1.3, 0, -3.2], [-3.8, 0, -.4], [-4.4, 0, 1.6], [-1.0, 0, 2.9]] }
  ];
  return {
    title: 'Ground-floor shopfront.', floor: 'Ground floor · retail podium',
    view: { position: [4.9, 1.6, 3.7], target: [-2.0, 1.1, -2.6] },
    tour: [
      { position: [5.0, 1.55, 3.9], target: [-1.0, 1.2, -2.6], duration: 4, label: 'Through the shopfront' },
      { position: [0.3, 1.55, -.2], target: [0.3, 1.4, -4.4], duration: 4, label: 'Wall of shelves' },
      { position: [-3.6, 1.55, .3], target: [-5.7, 1.2, 2.2], duration: 3, label: 'Textiles rail' },
      { position: [2.6, 1.55, -2.6], target: [4.8, 1.1, -1.2], duration: 3, label: 'Counter and till' },
      { position: [-0.4, 1.55, 0.4], target: [-2.6, 1.2, 9], duration: 5, label: 'Back out to the plaza' }
    ],
    hotspots: [
      { position: [0, 1.5, -4.3], label: 'Display wall', text: 'Oak shelving stocked with skincare, gifts and pharmacy essentials.' },
      { position: [-5.5, 1.5, 2.2], label: 'Textiles', text: 'Rail of cotton and silk garments in seasonal colours.' },
      { position: [4.7, 1.1, -1.2], label: 'Counter', text: 'Walnut counter with till and card terminal.' },
      { position: [0, 1.0, -1.8], label: 'Display table', text: 'Folded garments and gift boxes on an oak table.' }
    ],
    people
  };
}

// ------------------------------------------------------------------ GUEST ROOM
function guestroom(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'guestroom', 6.1, 6.1, M.parquet, { door: null }), { b, wall, anim } = R;
  b.sub(-2.94, 0, -.5, PI / 2, c => F.headboard(c, M, { w: 2.8, h: 1.3 }));
  b.sub(-1.85, 0, -.5, PI / 2, c => F.bed(c, M));
  for (const z of [-1.68, .68]) { b.sub(-2.7, 0, z, PI / 2, c => F.nightstand(c, M)); F.tableLamp(b, M, -2.7, .5, z, { h: .5, r: .15 }); }
  b.box(.14, .3, .2, -2.7, .65, .68, M.pal1, .3); b.box(.1, .02, .16, -2.7, .51, -1.68, M.black, .2);
  F.framedArt(wall.left, M, -2.95, 2.05, -.5, { w: 1.6, h: .8, ry: PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Guest room art', map: F.artTexture(3, [200, 30, 190]), roughness: .7 }) });
  const tvMat = new THREE.MeshStandardMaterial({ name: 'Guest room TV', map: F.projectScreenTexture('LAKESIDE PAVILION', 'Guest services · Room 2104', 'tv'), emissive: 0xffffff, roughness: .2 });
  tvMat.emissiveMap = tvMat.map; tvMat.emissiveIntensity = .6; anim.screens.push({ material: tvMat, base: .6 });
  F.tvScreen(wall.right, M, tvMat, 2.95, 1.6, -.9, -PI / 2, { w: 1.4, h: .8 });
  wall.right.box(.03, 2.4, 2.4, 2.955, 1.3, -.9, M.walnut);
  b.sub(2.65, 0, -.9, -PI / 2, c => F.desk(c, M, { w: 1.6 }));
  b.sub(2.05, 0, -.9, PI / 2, c => F.diningChair(c, M, { seat: M.linen, frame: M.walnut }));
  b.sub(2.7, 0, -2.3, -PI / 2, c => F.minibar(c, M));
  b.sub(.3, 0, -2.74, 0, c => F.wardrobe(c, M, { w: 1.6, h: 2.4 }));
  b.sub(-1.7, 0, -2.6, 0, c => F.luggageRack(c, M));
  wall.back.box(1.02, 2.2, .04, 1.85, 1.1, -2.955, M.walnut); wall.back.box(.9, 2.1, .03, 1.85, 1.05, -2.945, M.doorOak); wall.back.box(.3, .03, .03, 1.55, 1.02, -2.92, M.brass);
  F.rug(b, M, 2.4, 2.0, .7, -.5);
  b.sub(2.05, 0, 2.0, -2.0, c => F.armchair(c, M, { fabric: M.teal }));
  b.sub(1.1, 0, 2.35, 0, c => F.sideTable(c, M)); b.cyl(.04, .09, 1.1, .6, 2.35, M.porcelain, .038, 12); b.box(.18, .03, .13, 1.0, .575, 2.2, M.pal5, .4, .005);
  F.floorLamp(b, M, 2.6, 2.6);
  b.sub(-2.5, 0, 2.4, 0, c => F.plant(c, M, { h: 1.5, kind: 'ficus', seed: 81, pot: M.terracotta }));
  // curtains both sides of the glazing (shared animated material)
  b.beam([-2.95, 3.3, 2.78], [2.95, 3.3, 2.78], .012, M.bronze);
  for (const x of [-2.45, 2.45]) { const c = F.curtain(M, anim, { w: 1.1, h: 3.28 }); c.position.set(x, 1.66, 2.75); b.object(c); }
  R.downlights([-1.8, 1.8], [-1.8, 1.8], .06);
  R.light(-1.0, 2.5, -.4, 5, 7); R.light(1.6, 2.5, 1.6, 4, 6);
  R.finish();
  return {
    title: 'A room with a view.', floor: 'Hotel tower · guest floor',
    view: { position: [1.6, 1.6, -2.0], target: [-1.6, .95, 1.5] },
    tour: [
      { position: [1.6, 1.55, -2.1], target: [-1.8, 1.0, 0], duration: 4, label: 'King bed and headboard' },
      { position: [.2, 1.55, -1.6], target: [2.9, 1.4, -.9], duration: 3, label: 'Desk and entertainment wall' },
      { position: [-.4, 1.55, 1.0], target: [2.0, .9, 2.2], duration: 3, label: 'Armchair by the window' },
      { position: [0, 1.55, .6], target: [0, 1.3, 8], duration: 6, label: 'The lake from the room' }
    ],
    hotspots: [
      { position: [-1.85, .9, -.5], label: 'King bed', text: 'King bed with duvet, throw and an upholstered oak headboard.' },
      { position: [2.9, 1.6, -.9], label: 'Entertainment wall', text: 'Wall-mounted TV over a walnut work desk with mini bar.' },
      { position: [2.05, .9, 2.0], label: 'Window armchair', text: 'Teal armchair and side table facing the lake.' },
      { position: [1.85, 1.1, -2.9], label: 'Bathroom', text: 'Private bathroom behind the flush oak door.' }
    ],
    people: [seat(2.05, 2.0, -2.0, { variant: 'saree', seat: .42 })]
  };
}

// ------------------------------------------------------------------ SERVICED APARTMENT (B2)
// Concept interior for the serviced-apartment floors in Tower A: the hotel
// guest-room module (bed bay) extended by half a module into an open living
// bay with a kitchenette and a two-seat dining table. Not a measured plan.
function apartment(ctx) {
  const M = ctx.M, R = startRoom(ctx, 'apartment', 9.4, 6.1, M.parquet, { door: 'right', doorZ: -1.6 }), { b, wall, anim } = R;
  // Bed bay (left), mirroring the guest-room module.
  b.sub(-4.54, 0, -.5, PI / 2, c => F.headboard(c, M, { w: 2.8, h: 1.3 }));
  b.sub(-3.45, 0, -.5, PI / 2, c => F.bed(c, M));
  for (const z of [-1.68, .68]) { b.sub(-4.3, 0, z, PI / 2, c => F.nightstand(c, M)); F.tableLamp(b, M, -4.3, .5, z, { h: .5, r: .15 }); }
  F.framedArt(wall.left, M, -4.55, 2.05, -.5, { w: 1.6, h: .8, ry: PI / 2, art: new THREE.MeshStandardMaterial({ name: 'Apartment art', map: F.artTexture(5, [30, 120, 200]), roughness: .7 }) });
  b.sub(-2.6, 0, -2.74, 0, c => F.wardrobe(c, M, { w: 1.6, h: 2.4 }));
  b.sub(-4.1, 0, 2.45, 0, c => F.plant(c, M, { h: 1.5, kind: 'ficus', seed: 83, pot: M.terracotta }));
  // Slatted oak screen separates the bed bay from the living bay without closing the plan.
  for (let z = -2.6; z <= 1.0; z += .18) b.box(.05, 2.4, .06, -1.35, 1.2, z, M.oak);
  b.box(.08, .05, 3.8, -1.35, 2.42, -.8, M.oak); b.box(.08, .05, 3.8, -1.35, .03, -.8, M.oak);
  // Living bay: sofa facing a wall-mounted TV on the back wall, rug and coffee table.
  const tvMat = new THREE.MeshStandardMaterial({ name: 'Apartment TV', map: F.projectScreenTexture('LAKESIDE PAVILION', 'Serviced apartments · Tower A', 'tv'), emissive: 0xffffff, roughness: .2 });
  tvMat.emissiveMap = tvMat.map; tvMat.emissiveIntensity = .55; anim.screens.push({ material: tvMat, base: .55 });
  wall.back.box(2.6, 2.3, .03, .6, 1.35, -2.955, M.walnut);
  F.tvScreen(wall.back, M, tvMat, .6, 1.55, -2.93, 0, { w: 1.5, h: .85 });
  wall.back.box(1.8, .35, .4, .6, .18, -2.75, M.oak);
  F.rug(b, M, 3.0, 2.3, .6, .1);
  b.sub(.6, 0, 1.15, PI, c => F.sofa(c, M, { w: 2.2, fabric: M.sand, cushions: [M.teal, M.rust] }));
  b.sub(.6, 0, -.25, 0, c => F.coffeeTable(c, M, { w: 1.1 }));
  b.box(.3, .04, .22, .45, .42, -.25, M.pal1, .2); b.cyl(.05, .18, .85, .51, -.25, M.porcelain, .06, 12);
  F.floorLamp(b, M, -.7, 2.5);
  b.sub(2.1, 0, 2.3, -2.3, c => F.armchair(c, M, { fabric: M.teal }));
  // Kitchenette along the back wall: base run, marble top, sink, hob, tall fridge, wall units.
  b.box(2.5, .88, .62, 3.0, .44, -2.72, M.white, 0, .01);
  b.box(2.52, .04, .66, 3.0, .9, -2.72, M.marbleTop);
  b.box(2.5, .6, .02, 3.0, 1.25, -2.95, M.marbleTop);
  b.box(.5, .16, .38, 2.3, .83, -2.72, M.steel); b.box(.44, .02, .32, 2.3, .91, -2.72, M.black);
  b.beam([2.3, .92, -2.9], [2.3, 1.22, -2.9], .012, M.chrome); b.beam([2.3, 1.22, -2.9], [2.3, 1.2, -2.66], .012, M.chrome);
  b.box(.58, .012, .5, 3.6, .925, -2.72, M.black); for (const dx of [-.14, .14]) for (const dz of [-.12, .12]) b.cyl(.09, .006, 3.6 + dx, .935, -2.72 + dz, M.steelDark, .09, 16);
  b.box(.64, 2.05, .62, 4.4, 1.025, -2.72, M.steel, 0, .01); b.box(.02, .4, .03, 4.1, 1.1, -2.4, M.black);
  b.box(2.5, .72, .34, 3.0, 1.98, -2.86, M.oak); for (let i = 0; i < 4; i++) b.box(.02, .5, .02, 1.95 + i * .62, 1.98, -2.68, M.brass);
  for (let i = 0; i < 4; i++) b.box(.02, .02, .18, 1.95 + i * .62, .55, -2.4, M.brass);
  b.cyl(.07, .22, 2.75, 1.03, -2.78, M.porcelain, .07, 12); b.cyl(.05, .3, 2.95, 1.08, -2.8, M.pal2, .035, 12);
  // Two-seat dining table under a pair of pendants.
  b.sub(3.3, 0, .5, 0, c => F.squareTable(c, M, { w: .9, d: .9, top: M.oak, legs: M.black }));
  b.sub(3.3, 0, 1.25, PI, c => F.diningChair(c, M, { seat: M.linen, frame: M.walnut }));
  b.sub(3.3, 0, -.25, 0, c => F.diningChair(c, M, { seat: M.linen, frame: M.walnut }));
  b.cyl(.09, .12, 3.3, .8, .5, M.porcelain, .06, 12);
  for (const x of [3.05, 3.55]) F.pendant(b, M, x, H, .5, { drop: 1.3, style: 'globe' });
  // Curtains either side of the glazing (shared animated material).
  b.beam([-4.6, 3.3, 2.78], [4.6, 3.3, 2.78], .012, M.bronze);
  for (const x of [-4.05, 4.05]) { const c = F.curtain(M, anim, { w: 1.1, h: 3.28 }); c.position.set(x, 1.66, 2.75); b.object(c); }
  R.downlights([-3.4, -.4, 2.6], [-1.8, 1.8], .06);
  R.light(-3.0, 2.5, -.4, 5, 7); R.light(.8, 2.5, 1.0, 5, 7); R.light(3.3, 2.4, -1.4, 4, 6);
  R.finish();
  return {
    title: 'Serviced apartment.', floor: 'Tower A · serviced apartment floor',
    view: { position: [2.6, 1.6, -1.9], target: [-1.8, 1.0, 1.4] },
    tour: [
      { position: [2.7, 1.55, -1.9], target: [-1.5, 1.0, 1.0], duration: 5, label: 'Open-plan living bay with the lake beyond' },
      { position: [-.2, 1.55, 1.9], target: [-3.6, .9, -.6], duration: 4, label: 'Bed bay behind the oak screen' },
      { position: [1.2, 1.55, 1.6], target: [3.4, 1.0, -2.6], duration: 4, label: 'Kitchenette and dining for two' },
      { position: [3.6, 1.55, 2.2], target: [.8, 1.2, -2.6], duration: 4, label: 'Sofa and entertainment wall' },
      { position: [.4, 1.55, .4], target: [.4, 1.3, 9], duration: 6, label: 'The lake from the apartment' }
    ],
    hotspots: [
      { position: [-3.45, .9, -.5], label: 'King bed', text: 'The hotel guest-room bed module, reused for the serviced apartments.' },
      { position: [.6, .9, 1.15], label: 'Living bay', text: 'Sofa, rug and coffee table facing a wall-mounted TV.' },
      { position: [3.0, 1.0, -2.6], label: 'Kitchenette', text: 'Marble-topped run with sink, induction hob, fridge and wall units.' },
      { position: [3.3, .9, .5], label: 'Dining', text: 'Oak table for two under glass pendants.' },
      { position: [-1.35, 1.6, -.8], label: 'Oak screen', text: 'Slatted screen keeps the plan open while separating the bed bay.' }
    ],
    people: [seat(.35, 1.1, PI, { variant: 'panjabi', seat: .44 }), { x: 2.6, y: 0, z: -2.1, rotation: PI, pose: 'idle', variant: 'salwar' }]
  };
}

export function buildRooms(ctx) {
  extendMaterials(ctx.M);
  return { gym: gym(ctx), restaurant: restaurant(ctx), lobby: lobby(ctx), guestroom: guestroom(ctx), coffee: coffee(ctx), conference: conference(ctx), retail: retail(ctx), apartment: apartment(ctx) };
}
