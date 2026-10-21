import * as THREE from 'three';
import { rng, textTexture, canvasTexture } from './interiors-kit.js';

// Product-level furniture builders. Every function authors in a local frame:
// origin on the floor at the piece's centre, the user of the piece faces +z
// (a chair's backrest is at -z, a treadmill console is at +z). Static parts go
// into the Builder batches; animated parts are added with b.object() and
// registered on the `anim` registry so update() can move them.

const PI = Math.PI;

// ---------------------------------------------------------------- seating
export function diningChair(b, M, { seat = M.olive, frame = M.oak } = {}) {
  b.box(.46, .05, .46, 0, .425, 0, frame, 0, .01);
  b.box(.46, .08, .45, 0, .49, .005, seat, 0, .035);
  b.box(.44, .46, .055, 0, .8, -.205, seat, 0, .025, -.12);
  for (const s of [-1, 1]) {
    b.beam([s * .2, 0, -.19], [s * .205, 1.02, -.255], .018, frame);
    b.cyl(.011, .41, s * .19, .205, .18, frame, .019);
  }
  b.box(.43, .045, .04, 0, 1.03, -.258, frame, 0, .01);
  b.box(.43, .025, .025, 0, .32, .19, frame);
}

export function bistroChair(b, M, { seat = M.leather, frame = M.black } = {}) {
  b.cyl(.21, .035, 0, .445, 0, frame, .22, 24);
  b.cyl(.2, .04, 0, .48, 0, seat, .2, 24);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.beam([Math.sin(a) * .17, .43, Math.cos(a) * .17], [Math.sin(a) * .21, 0, Math.cos(a) * .21], .011, frame); }
  // bent-tube back
  b.beam([-.19, .44, -.17], [-.2, .86, -.24], .011, frame); b.beam([.19, .44, -.17], [.2, .86, -.24], .011, frame);
  b.box(.4, .14, .03, 0, .84, -.235, seat, 0, .012, -.1);
}

export function stool(b, M, { seat = M.leather, frame = M.steelDark, h = .75 } = {}) {
  b.cyl(.17, .06, 0, h - .03, 0, seat, .17, 24);
  b.cyl(.16, .02, 0, h - .07, 0, frame, .16, 24);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.beam([Math.sin(a) * .1, h - .08, Math.cos(a) * .1], [Math.sin(a) * .19, 0, Math.cos(a) * .19], .011, frame); }
  b.torus(.17, .008, 0, .25, 0, frame, PI / 2);
}

export function officeChair(b, M, { seat = M.leatherBlack } = {}) {
  for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5; b.beam([0, .07, 0], [Math.sin(a) * .3, .05, Math.cos(a) * .3], .018, M.chrome); b.sphere(.03, Math.sin(a) * .3, .03, Math.cos(a) * .3, M.black); }
  b.cyl(.028, .32, 0, .24, 0, M.chrome, .024);
  b.box(.5, .09, .5, 0, .45, 0, seat, 0, .04);
  b.box(.48, .56, .08, 0, .83, -.24, seat, 0, .04, -.1);
  b.box(.44, .1, .06, 0, 1.0, -.23, seat, 0, .02, -.1);
  for (const s of [-1, 1]) { b.beam([s * .26, .48, -.15], [s * .26, .66, -.12], .014, M.black); b.box(.06, .025, .3, s * .26, .68, 0, M.black, 0, .01); }
}

export function sofa(b, M, { w = 2.2, fabric = M.sand, legs = M.bronze, cushions = [M.rust, M.teal] } = {}) {
  const d = .9, n = w > 1.8 ? 3 : 2, cw = (w - .3) / n;
  b.box(w, .2, d, 0, .28, 0, fabric, 0, .05);
  b.box(w, .5, .2, 0, .5, -d / 2 + .1, fabric, 0, .05);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + .15 + cw * (i + .5);
    b.box(cw - .03, .15, d - .34, x, .455, .06, fabric, 0, .06);
    b.box(cw - .05, .44, .17, x, .72, -d / 2 + .3, fabric, 0, .07, -.12);
  }
  for (const s of [-1, 1]) b.box(.15, .58, d, s * (w / 2 - .075), .47, 0, fabric, 0, .05);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(.016, .18, sx * (w / 2 - .12), .09, sz * (d / 2 - .12), legs, .02);
  cushions.forEach((cm, i) => { const s = i ? 1 : -1; b.box(.42, .42, .13, s * (w / 2 - .42), .72, -.1, cm, s * .25, .05, -.2); });
}

export function armchair(b, M, { fabric = M.olive, legs = M.oak } = {}) {
  b.box(.84, .2, .82, 0, .3, 0, fabric, 0, .06);
  b.box(.6, .14, .55, 0, .46, .07, fabric, 0, .06);
  b.box(.84, .5, .2, 0, .58, -.31, fabric, 0, .06, -.1);
  for (const s of [-1, 1]) b.box(.14, .5, .8, s * .35, .5, 0, fabric, 0, .05);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(.014, .2, sx * .34, .1, sz * .32, legs, .022);
}

// ---------------------------------------------------------------- tables
export function roundTable(b, M, { r = .75, cloth = true, top = M.oak, base = M.bronze } = {}) {
  b.cyl(.32, .03, 0, .015, 0, base, .3);
  b.cyl(.045, .7, 0, .37, 0, base, .04);
  b.cyl(r, .04, 0, .745, 0, top, r, 36);
  if (cloth) b.lathe([[0, .77], [r + .01, .77], [r + .05, .752], [r + .11, .64], [r + .14, .5], [r + .13, .49], [r + .1, .6], [r + .03, .745], [0, .745]], 0, 0, 0, M.linenWhite, 40);
}

export function squareTable(b, M, { w = .8, d = .8, top = M.oak, legs = M.bronze, cloth = false } = {}) {
  b.box(w, .04, d, 0, .745, 0, top, 0, .005);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(.016, .73, sx * (w / 2 - .06), .365, sz * (d / 2 - .06), legs, .022);
  b.box(w - .12, .05, .05, 0, .7, d / 2 - .06, legs); b.box(w - .12, .05, .05, 0, .7, -d / 2 + .06, legs);
  if (cloth) b.box(w + .2, .015, d + .2, 0, .775, 0, M.linenWhite, 0, .005);
}

/** A place setting authored facing the diner (diner sits at +z). */
export function placeSetting(b, M, { wine = true } = {}) {
  b.cyl(.135, .008, 0, .004, 0, M.porcelain, .14, 24);
  b.cyl(.095, .004, 0, .01, 0, M.porcelain, .1, 20);
  b.box(.13, .012, .13, 0, .018, 0, M.sand, PI / 4, .004);
  b.box(.016, .003, .19, -.18, .003, .02, M.steel); b.box(.03, .003, .06, -.18, .004, -.07, M.steel);
  b.box(.017, .003, .21, .18, .003, .02, M.steel); b.box(.012, .003, .05, .18, .004, .11, M.steel);
  if (wine) b.lathe([[0, 0], [.03, 0], [.03, .006], [.005, .01], [.005, .1], [.02, .115], [.035, .16], [.032, .215], [0, .22]], .23, 0, -.12, M.glassware, 18);
  b.lathe([[0, 0], [.028, 0], [.03, .04], [.032, .09], [.03, .092], [.026, .05], [.025, .006], [0, .006]], -.24, 0, -.1, M.glassware, 16);
}

export function tableCentre(b, M, { card = true } = {}) {
  b.lathe([[0, 0], [.035, 0], [.045, .04], [.03, .11], [.022, .15], [.028, .17], [0, .17]], .08, 0, .06, M.porcelain, 16);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; b.beam([.08, .15, .06], [.08 + Math.sin(a) * .05, .3 + i * .02, .06 + Math.cos(a) * .05], .003, M.leavesLight); b.sphere(.022, .08 + Math.sin(a) * .055, .31 + i * .02, .06 + Math.cos(a) * .055, [M.rust, M.pal3, M.pal4][i], 1, .7, 1, 10); }
  b.cyl(.025, .05, -.09, .025, .05, M.porcelain, .025, 12); b.sphere(.008, -.09, .062, .05, M.bulb, 1, 1.6, 1, 8);
  if (card) { b.box(.1, .16, .004, -.02, .078, -.12, M.paper, 0, 0, .3); b.box(.1, .16, .004, -.02, .078, -.17, M.paper, 0, 0, -.3); }
}

export function coffeeTable(b, M, { w = 1.1, top = M.oak } = {}) {
  const g = new THREE.CylinderGeometry(.5, .5, .035, 32); g.scale(w, 1, .6);
  b.add(g, top, 0, .4, 0);
  for (const a of [.6, 2.7, 4.3]) b.cyl(.016, .38, Math.sin(a) * .34 * w, .19, Math.cos(a) * .22, M.bronze, .02);
  b.box(.3, .03, .22, -.2, .435, .05, M.pal1); b.box(.26, .025, .2, -.2, .46, .05, M.pal0);
  b.cyl(.14, .015, .25, .425, -.05, M.brass, .14); b.lathe([[0, 0], [.06, 0], [.05, .09], [.03, .14], [0, .14]], .25, .43, -.05, M.porcelain, 14);
  b.sphere(.07, .25, .61, -.05, M.leavesLight, 1, .8, 1, 10);
}

export function sideTable(b, M) {
  b.cyl(.25, .025, 0, .55, 0, M.marbleTop, .25, 24); b.cyl(.025, .54, 0, .27, 0, M.brass, .022); b.cyl(.14, .02, 0, .01, 0, M.brass, .13);
}

// ---------------------------------------------------------------- lighting fittings
export function pendant(b, M, x, yCeil, z, { drop = 1.15, style = 'cone', cord = M.black } = {}) {
  b.cyl(.05, .02, x, yCeil - .01, z, M.bronze, .045, 16);
  const y = yCeil - drop;
  b.beam([x, yCeil, z], [x, y + (style === 'cone' ? .22 : .08), z], .004, cord);
  if (style === 'cone') {
    b.lathe([[.19, 0], [.18, .012], [.045, .2], [.04, .24], [0, .24]], x, y, z, M.pendant, 28);
    b.sphere(.035, x, y + .07, z, M.bulb, 1, 1.2, 1, 10);
  } else if (style === 'globe') {
    b.cyl(.02, .06, x, y + .09, z, M.brass, .022, 12);
    b.sphere(.075, x, y, z, M.glassware, 1, 1, 1, 16);
    b.sphere(.02, x, y, z, M.bulb, 1, 1.5, 1, 8);
  } else if (style === 'dome') {
    b.lathe([[.28, 0], [.27, .01], [.2, .14], [.08, .22], [.03, .25], [0, .25]], x, y, z, M.pendant, 32);
    b.sphere(.04, x, y + .08, z, M.bulb, 1, 1.2, 1, 10);
  } else if (style === 'linear') {
    b.box(1.6, .05, .08, x, y, z, M.bronze, 0, .01); b.box(1.5, .012, .05, x, y - .03, z, M.bulb);
  }
}

export function tableLamp(b, M, x, y, z, { h = .55, r = .17 } = {}) {
  b.cyl(.07, .02, x, y + .01, z, M.brass, .065, 16);
  b.lathe([[0, .02], [.045, .02], [.05, .06], [.028, .2], [.02, .33], [0, .33]], x, y, z, M.brass, 16);
  b.lathe([[r, h - .24], [r * .98, h - .23], [r * .8, h], [r * .78, h - .01], [r * .95, h - .22], [0, h - .22]], x, y, z, M.lampShade, 24);
  b.sphere(.03, x, y + h - .14, z, M.bulb, 1, 1.3, 1, 8);
}

export function floorLamp(b, M, x, z) {
  b.cyl(.14, .02, x, .01, z, M.bronze, .13, 20); b.cyl(.012, 1.45, x, .74, z, M.bronze, .012);
  b.lathe([[.17, 1.45], [.2, 1.45], [.17, 1.72], [.15, 1.72]], x, 0, z, M.lampShade, 24); b.sphere(.03, x, 1.55, z, M.bulb, 1, 1.3, 1, 8);
}

export function downlight(b, M, x, yCeil, z, r = .07) {
  b.cyl(r + .015, .006, x, yCeil - .003, z, M.white, r + .015, 18);
  b.cyl(r, .004, x, yCeil - .006, z, M.downlight, r, 18);
}

// ---------------------------------------------------------------- plants & décor
export function plant(b, M, { h = 1.6, kind = 'ficus', pot = M.stonePot, scale = 1, seed = 3 } = {}) {
  const r = rng(seed), pr = .24 * scale, ph = .42 * scale;
  b.lathe([[0, 0], [pr * .82, 0], [pr * .95, .04], [pr, ph], [pr * .9, ph], [pr * .86, ph - .03], [0, ph - .03]], 0, 0, 0, pot, 24);
  b.cyl(pr * .86, .02, 0, ph - .035, 0, M.soil, pr * .86, 20);
  if (kind === 'palm') {
    b.beam([0, ph - .05, 0], [0, h * .5, 0], .03 * scale, M.soil);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39996, tilt = .55 + r() * .45, len = (.55 + r() * .25) * h * .6;
      const g = new THREE.SphereGeometry(1, 8, 6); g.scale(.09, .012, len / 2);
      g.rotateX(-tilt + .25); g.translate(0, 0, len / 2); g.rotateY(a);
      b.add(g, i % 3 ? M.leaves : M.leavesLight, 0, h * .5 - .05 + r() * .15, 0);
    }
  } else if (kind === 'ficus') {
    b.beam([0, ph - .05, 0], [.03, h * .55, .02], .022 * scale, M.soil);
    b.beam([0, h * .4, 0], [-.18, h * .62, .1], .013, M.soil); b.beam([0, h * .45, 0], [.2, h * .66, -.12], .013, M.soil);
    for (let i = 0; i < 34; i++) {
      const a = r() * PI * 2, rad = r() * .42 * scale, y = h * .5 + (r() - .3) * h * .55;
      const g = new THREE.SphereGeometry(.11 * scale, 7, 5); g.scale(1, .45, 1); g.rotateZ(r() - .5); g.rotateY(a);
      b.add(g, r() > .4 ? M.leaves : M.leavesLight, Math.sin(a) * rad, y, Math.cos(a) * rad);
    }
  } else { // tabletop succulent
    for (let i = 0; i < 9; i++) { const a = i * 2.4; b.sphere(.04 * scale, Math.sin(a) * .05 * scale, ph + .02, Math.cos(a) * .05 * scale, i % 2 ? M.leaves : M.leavesLight, 1, .5, 1.6, 8); }
  }
}

export function rug(b, M, w, d, x, z, mat) { b.box(w, .012, d, x, .006, z, mat || M.carpet, 0, .004); }

export function framedArt(b, M, x, y, z, { w = 1.2, h = .8, ry = 0, art = M.pal2, frame = M.bronze } = {}) {
  b.sub(x, y, z, ry, c => { c.box(w, h, .035, 0, 0, 0, frame); c.box(w - .08, h - .08, .01, 0, 0, .017, M.paper); c.box(w - .22, h - .22, .006, 0, 0, .024, art); });
}

// ---------------------------------------------------------------- gym equipment
export function treadmill(b, M, anim) {
  b.box(.86, .12, 1.95, 0, .11, -.1, M.black, 0, .03);
  for (const s of [-1, 1]) b.box(.07, .03, 1.7, s * .37, .185, -.15, M.plastic, 0, .01);
  b.box(.86, .05, .14, 0, .045, -1.05, M.black);
  b.box(.86, .22, .5, 0, .2, .75, M.plastic, 0, .045, -.2);
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(.58, 1.55), M.belt);
  belt.rotation.x = -PI / 2; belt.position.set(0, .176, -.15); belt.receiveShadow = true; belt.name = 'Treadmill belt';
  b.object(belt);
  for (const s of [-1, 1]) {
    b.beam([s * .38, .28, .86], [s * .3, 1.32, .6], .03, M.steelDark);
    b.beam([s * .43, 1.0, .62], [s * .43, .98, -.12], .026, M.steel);
    b.beam([s * .43, 1.0, .62], [s * .33, 1.22, .62], .026, M.steel);
    b.sphere(.028, s * .43, .98, -.12, M.steel);
  }
  b.box(.8, .3, .2, 0, 1.4, .58, M.black, 0, .03, .45);
  b.box(.56, .2, .012, 0, 1.4457, .4855, M.console, 0, 0, .45);
  b.box(.7, .06, .12, 0, 1.24, .46, M.plastic, 0, .02, .45);
  b.cyl(.04, .06, -.3, 1.26, .45, M.black, .045, 12); b.cyl(.03, .14, -.3, 1.35, .45, M.clearBottle, .03, 12);
  anim.belts.push(belt);
}

export function spinBike(b, M, anim) {
  b.box(.54, .05, .09, 0, .035, .45, M.black, 0, .02); b.box(.54, .05, .09, 0, .035, -.45, M.black, 0, .02);
  b.box(.08, .06, 1.0, 0, .06, 0, M.black, 0, .01);
  b.beam([0, .09, .4], [0, .98, .28], .03, M.steelDark);
  b.beam([0, .09, -.42], [0, .92, -.3], .03, M.steelDark);
  b.beam([0, .42, .0], [0, .96, .27], .024, M.steelDark);
  b.beam([0, .42, .0], [0, .9, -.3], .024, M.steelDark);
  b.beam([0, .42, 0], [0, .3, .38], .022, M.steelDark);
  b.cyl(.25, .045, 0, .3, .38, M.steelDark, .25, 36, 0, PI / 2);
  b.cyl(.055, .07, 0, .3, .38, M.black, .055, 16, 0, PI / 2);
  b.box(.3, .16, .1, 0, .3, .2, M.plastic, 0, .03);
  const crank = new THREE.Group(); crank.position.set(0, .42, 0); crank.name = 'Bike crank';
  const armMat = M.steel;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.028, .36, .022), armMat); arm.position.x = -.075; crank.add(arm);
  const arm2 = arm.clone(); arm2.position.x = .075; crank.add(arm2);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .2, 10).rotateZ(PI / 2), armMat); crank.add(axle);
  const pedals = [];
  for (const [sx, sy] of [[-.12, .17], [.12, -.17]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .075), M.plastic); p.position.set(sx, sy, 0); crank.add(p); pedals.push(p); }
  crank.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  b.object(crank);
  anim.cranks.push({ crank, pedals });
  b.box(.17, .05, .28, 0, .96, -.33, M.leatherBlack, 0, .02); b.box(.11, .05, .14, 0, .965, -.16, M.leatherBlack, 0, .02);
  b.beam([0, .98, .28], [0, 1.04, .34], .024, M.steelDark);
  b.beam([-.24, 1.04, .34], [.24, 1.04, .34], .016, M.black);
  for (const s of [-1, 1]) { b.beam([s * .24, 1.04, .34], [s * .24, 1.08, .58], .016, M.black); b.beam([s * .24, 1.08, .58], [s * .1, 1.1, .64], .016, M.black); }
  b.box(.16, .1, .02, 0, 1.1, .48, M.black, 0, .005, .5); b.box(.12, .06, .006, 0, 1.106, .468, M.console, 0, 0, .5);
}

export function dumbbellRack(b, M, { pairs = 7 } = {}) {
  const w = pairs * .36 + .2;
  for (const s of [-1, 1]) { b.beam([s * w / 2, 0, .3], [s * w / 2, .78, -.2], .025, M.steelDark); b.beam([s * w / 2, 0, -.32], [s * w / 2, .78, -.2], .025, M.steelDark); b.box(.08, .03, .64, s * w / 2, .015, 0, M.black); }
  for (const [y, z] of [[.34, .12], [.72, -.2]]) {
    b.box(w, .05, .5, 0, y, z, M.steelDark, 0, .01, -.18);
    for (let i = 0; i < pairs; i++) {
      const x = -w / 2 + .28 + i * .36, rad = .035 + i * .007, half = .07 + i * .012;
      for (const s of [-1, 1]) { b.cyl(rad, half, x + s * (.1 + half / 2), y + .05 + rad, z, M.rubber, rad, 6, 0, PI / 2); }
      b.cyl(.015, .2, x, y + .05 + rad, z, M.steel, .015, 10, 0, PI / 2);
    }
  }
}

export function benchPress(b, M) {
  b.box(.32, .08, 1.25, 0, .46, 0, M.leatherBlack, 0, .03);
  b.box(.24, .05, 1.1, 0, .4, 0, M.steelDark);
  b.beam([0, .38, .45], [0, 0, .45], .025, M.steelDark); b.beam([0, .38, -.45], [0, 0, -.45], .025, M.steelDark);
  b.box(.5, .04, .08, 0, .02, .45, M.black); b.box(.5, .04, .08, 0, .02, -.45, M.black);
  for (const s of [-1, 1]) { b.beam([s * .55, 0, -.6], [s * .55, 1.1, -.6], .03, M.steelDark); b.box(.1, .12, .14, s * .55, 1.12, -.6, M.steelDark); b.box(.4, .04, .3, s * .55, .02, -.6, M.black); }
  b.beam([-1.1, 1.2, -.6], [1.1, 1.2, -.6], .014, M.steel);
  for (const s of [-1, 1]) { b.cyl(.22, .035, s * .8, 1.2, -.6, M.black, .22, 28, 0, PI / 2); b.cyl(.16, .03, s * .86, 1.2, -.6, M.black, .16, 24, 0, PI / 2); b.cyl(.02, .06, s * .74, 1.2, -.6, M.steel, .02, 10, 0, PI / 2); }
}

export function kettlebell(b, M, x, z, r = .09) { b.sphere(r, x, r, z, M.black, 1, 1, 1, 14); b.torus(r * .7, .014, x, r * 1.9, z, M.black, 0, 0, 0); }

export function waterCooler(b, M) {
  b.box(.34, .95, .36, 0, .475, 0, M.white, 0, .02); b.box(.3, .08, .14, 0, .55, .18, M.plastic, 0, .01);
  b.lathe([[0, .95], [.14, .95], [.14, 1.2], [.07, 1.3], [.07, 1.38], [.06, 1.38], [.06, 1.29], [.13, 1.2], [.13, .96], [0, .96]], 0, 0, 0, M.clearBottle, 18);
}

export function towelShelf(b, M) {
  b.box(.6, 1.4, .4, 0, .7, 0, M.oak, 0, .01);
  for (let i = 0; i < 3; i++) { const y = .25 + i * .42; b.box(.56, .5, .36, 0, y + .22, 0, M.ceiling); for (let k = 0; k < 3; k++) b.cyl(.06, .34, -.18 + k * .18, y + .09, .02, M.porcelain, .06, 12, Math.PI / 2); }
}

// ---------------------------------------------------------------- hospitality joinery
export function receptionDesk(b, M, { w = 5 } = {}) {
  b.box(w, 1.1, .72, 0, .55, 0, M.walnut, 0, .01);
  b.box(w + .12, .06, .86, 0, 1.13, -.04, M.marbleTop, 0, .005);
  b.box(w - .3, .025, .03, 0, .1, .365, M.cove);
  for (let x = -w / 2 + .5; x < w / 2 - .3; x += 1) b.box(.014, .96, .025, x, .6, .365, M.brass);
  b.box(w - .3, .04, .5, 0, .75, -.6, M.oak); for (const x of [-w / 2 + .4, 0, w / 2 - .4]) b.box(.04, .72, .46, x, .36, -.6, M.oak);
  for (const x of [-w / 4, w / 4]) { b.box(.5, .3, .02, x, 1.08, -.6, M.black, 0, 0, .1); b.box(.46, .26, .006, x, 1.08, -.587, M.screen, 0, 0, .1); b.cyl(.03, .2, x, .85, -.62, M.black, .07); b.box(.4, .02, .14, x, .77, -.45, M.black, 0, .005); }
  b.cyl(.045, .04, w / 2 - .55, 1.18, .14, M.brass, .04, 16); b.sphere(.045, w / 2 - .55, 1.2, .14, M.brass, 1, .8, 1, 12);
  b.lathe([[0, 0], [.07, 0], [.09, .12], [.05, .3], [.06, .36], [0, .36]], -w / 2 + .6, 1.16, .1, M.porcelain, 16);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; b.beam([-w / 2 + .6, 1.4, .1], [-w / 2 + .6 + Math.sin(a) * .14, 1.68 + (i % 2) * .08, .1 + Math.cos(a) * .14], .003, M.leavesLight); b.sphere(.03, -w / 2 + .6 + Math.sin(a) * .15, 1.7 + (i % 2) * .08, .1 + Math.cos(a) * .15, i % 2 ? M.pal3 : M.porcelain, 1, .6, 1, 8); }
  b.box(.14, .08, .1, .6, 1.2, .1, M.pal0); b.box(.12, .005, .18, -.6, 1.163, .1, M.paper);
}

export function luggageTrolley(b, M) {
  b.box(.95, .05, .55, 0, .17, 0, M.bronze, 0, .01); b.box(.85, .012, .45, 0, .2, 0, M.carpet);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(.06, .04, sx * .36, .06, sz * .2, M.black, .06, 14, 0, PI / 2);
  for (const s of [-1, 1]) { b.beam([s * .44, .2, -.25], [s * .44, 1.85, -.25], .016, M.brass); b.beam([s * .44, .2, .25], [s * .44, 1.85, .25], .016, M.brass); b.torus(.25, .016, s * .44, 1.85, 0, M.brass, 0, PI / 2); }
  b.beam([-.44, 2.1, 0], [.44, 2.1, 0], .016, M.brass);
  b.box(.5, .7, .25, -.15, .56, -.08, M.pal1, 0, .03); b.box(.4, .55, .22, .25, .48, .12, M.pal7, 0, .03); b.box(.3, .22, .2, -.15, 1.02, -.08, M.leather, 0, .03);
  b.box(.12, .025, .03, -.15, .92, -.08, M.black); b.box(.1, .025, .03, .25, .77, .12, M.black);
}

export function liftDoors(b, M, x, z, ry) {
  b.sub(x, 0, z, ry, c => {
    c.box(2.1, 2.5, .09, 0, 1.25, 0, M.steel);
    c.box(1.9, 2.3, .03, 0, 1.15, .035, M.black);
    for (const s of [-1, 1]) c.box(.9, 2.26, .02, s * .47, 1.15, .055, M.steel);
    c.box(.3, .12, .02, 0, 2.6, .055, M.black); c.box(.26, .07, .006, 0, 2.6, .066, M.logoGlow);
    c.box(.1, .2, .02, 1.3, 1.05, .055, M.steel); c.sphere(.012, 1.3, 1.08, .07, M.bulb, 1, 1, .5, 8);
  });
}

export function wallScreen(b, M, screenMat, x, y, z, { w = 3.2, h = 1.8, ry = 0 } = {}) {
  b.sub(x, y, z, ry, c => { c.box(w, h, .05, 0, 0, 0, M.black, 0, .01); c.box(w - .1, h - .1, .01, 0, 0, .025, screenMat); });
}

export function conferenceTable(b, M, { l = 5.6, w = 1.6 } = {}) {
  b.box(l, .05, w, 0, .745, 0, M.walnut, 0, .01);
  b.box(l - .1, .03, w - .1, 0, .705, 0, M.bronze);
  for (const s of [-1, 1]) { b.box(.9, .68, .7, s * (l / 2 - 1.2), .35, 0, M.walnut, 0, .005); b.box(.92, .02, .72, s * (l / 2 - 1.2), .71, 0, M.brass); }
  b.box(.6, .02, .12, 0, .775, 0, M.black); b.box(.56, .004, .08, 0, .787, 0, M.steelDark);
  for (const x of [-1.6, 0, 1.6]) { b.beam([x, .775, .05], [x + .12, 1.05, .1], .005, M.black); b.sphere(.018, x + .12, 1.05, .1, M.black); b.box(.1, .015, .06, x, .78, .05, M.black); }
  b.box(.5, .03, .2, 0, .785, -.4, M.steel); for (let i = 0; i < 3; i++) b.lathe([[0, 0], [.03, 0], [.032, .18], [.028, .22], [0, .22]], -.15 + i * .15, .8, -.4, M.clearBottle, 12);
}

export function seatKit(b, M, x, z, ry) { // notepad, pen, glass for a conference seat (facing the table)
  b.sub(x, .77, z, ry, c => { c.box(.21, .005, .3, 0, 0, 0, M.paper, .05); c.beam([-.07, .006, -.1], [.03, .006, .12], .004, M.black); c.lathe([[0, 0], [.03, 0], [.032, .07], [.03, .09], [0, .09]], .22, 0, -.05, M.glassware, 12); });
}

export function credenza(b, M, { w = 2.4 } = {}) {
  b.box(w, .78, .5, 0, .4, 0, M.walnut, 0, .008);
  for (let i = 1; i < 4; i++) b.box(.006, .66, .006, -w / 2 + i * w / 4, .42, .253, M.bronze);
  b.box(w + .04, .03, .54, 0, .8, 0, M.marbleTop);
  b.lathe([[0, 0], [.09, 0], [.1, .22], [.07, .3], [.03, .34], [.03, .38], [0, .38]], -.7, .815, 0, M.steel, 16);
  b.box(.5, .015, .3, .2, .82, 0, M.steel); for (let i = 0; i < 6; i++) b.cyl(.035, .07, .02 + (i % 3) * .14, .86, -.07 + Math.floor(i / 3) * .14, M.porcelain, .038, 12);
  b.lathe([[0, 0], [.1, 0], [.16, .05], [.17, .08], [0, .08]], .8, .815, 0, M.porcelain, 18); b.sphere(.07, .8, .9, 0, M.pal3, 1, .8, 1, 10); b.sphere(.05, .72, .89, .05, M.pal4, 1, .9, 1, 10);
}

// ---------------------------------------------------------------- retail
const PACK = ['pal0', 'pal1', 'pal2', 'pal3', 'pal4', 'pal5', 'pal6', 'pal7'];
export function shelfUnit(b, M, { w = 3, shelves = 5, depth = .4, seed = 5, items = 'mixed', body = M.oak } = {}) {
  const r = rng(seed), h = .32 + shelves * .42;
  b.box(w, h, .03, 0, h / 2, -depth / 2 + .015, M.white);
  for (const s of [-1, 1]) b.box(.03, h, depth, s * (w / 2 - .015), h / 2, 0, body);
  for (let i = 0; i <= shelves; i++) {
    const y = .12 + i * .42; b.box(w - .06, .03, depth, 0, y, 0, body);
    if (i === shelves) continue;
    let x = -w / 2 + .12;
    while (x < w / 2 - .12) {
      const t = r();
      if (items === 'bottles' || (items === 'mixed' && t < .4)) {
        const rad = .03 + r() * .025, bh = .14 + r() * .14, gm = [M.amber, M.greenGlass, M.clearBottle, M.porcelain, M.pal0][Math.floor(r() * 5)];
        b.cyl(rad, bh, x + rad, y + .015 + bh / 2, -.02 + r() * .08, gm, rad * .95, 12); b.cyl(rad * .5, .025, x + rad, y + .015 + bh + .012, -.02, M.black, rad * .5, 10);
        x += rad * 2 + .025;
      } else {
        const bw = .08 + r() * .14, bh = .1 + r() * .2, bd = .08 + r() * .1, pm = M[PACK[Math.floor(r() * PACK.length)]];
        b.box(bw, bh, bd, x + bw / 2, y + .015 + bh / 2, -.03 + r() * .06, pm, (r() - .5) * .08, .003);
        b.box(bw * .6, bh * .3, .004, x + bw / 2, y + .015 + bh * .6, -.03 + r() * .06 + bd / 2, M.paper);
        x += bw + .03 + r() * .06;
      }
    }
  }
}

export function garmentStack(b, M, x, y, z, mats, seed = 1) {
  const r = rng(seed);
  mats.forEach((m, i) => b.box(.34, .04, .28, x + (r() - .5) * .02, y + .02 + i * .04, z + (r() - .5) * .02, m, (r() - .5) * .12, .012));
}

export function displayTable(b, M, { w = 1.6, d = .9, seed = 2 } = {}) {
  b.box(w, .05, d, 0, .78, 0, M.oak, 0, .008);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(.06, .75, .06, sx * (w / 2 - .08), .375, sz * (d / 2 - .08), M.oak);
  b.box(w - .3, .03, d - .3, 0, .36, 0, M.oak);
  const fabrics = [M.rust, M.teal, M.sand, M.olive, M.linen, M.charcoal];
  garmentStack(b, M, -w / 4, .805, -d / 4, [fabrics[0], fabrics[2], fabrics[4], fabrics[1]], seed);
  garmentStack(b, M, w / 4, .805, -d / 4, [fabrics[3], fabrics[5], fabrics[2]], seed + 1);
  garmentStack(b, M, -w / 4, .805, d / 4, [fabrics[1], fabrics[4], fabrics[0], fabrics[5], fabrics[2]], seed + 2);
  b.box(.2, .26, .005, w / 4, .95, d / 4, M.paper, -.3); b.box(.3, .2, .25, w / 4 + .05, .905, d / 4 - .22, M.pal0, .2, .01); b.box(.31, .035, .04, w / 4 + .05, .905, d / 4 - .22, M.teal, .2); b.box(.04, .035, .26, w / 4 + .05, .905, d / 4 - .22, M.teal, .2);
}

export function clothingRail(b, M, { w = 1.8, seed = 4 } = {}) {
  const r = rng(seed);
  for (const s of [-1, 1]) { b.beam([s * w / 2, 0, 0], [s * w / 2, 1.6, 0], .014, M.brass); b.box(.5, .03, .06, s * w / 2, .015, 0, M.brass); }
  b.beam([-w / 2, 1.6, 0], [w / 2, 1.6, 0], .014, M.brass);
  const fabrics = [M.rust, M.teal, M.sand, M.olive, M.linen, M.charcoal, M.pal5, M.pal6];
  for (let x = -w / 2 + .12; x < w / 2 - .1; x += .1 + r() * .06) {
    b.beam([x, 1.48, 0], [x - .07, 1.42, 0], .003, M.steel); b.beam([x, 1.48, 0], [x + .07, 1.42, 0], .003, M.steel); b.beam([x, 1.48, 0], [x, 1.6, 0], .004, M.steel);
    const long = r() > .5, fm = fabrics[Math.floor(r() * fabrics.length)]; b.box(.4, long ? 1.0 : .62, .05, x, 1.42 - (long ? .5 : .31), 0, fm, 0, .02); b.box(.36, .08, .055, x, 1.4, 0, fm, 0, .02);
  }
}

export function shopCounter(b, M, { w = 1.8 } = {}) {
  b.box(w, .95, .6, 0, .475, 0, M.walnut, 0, .008); b.box(w + .06, .04, .66, 0, .97, 0, M.marbleTop);
  b.box(w - .2, .02, .03, 0, .08, .305, M.cove);
  b.box(.34, .04, .3, .4, 1.01, 0, M.black); b.box(.3, .22, .02, .4, 1.14, -.08, M.black, 0, .005, -.3); b.box(.27, .19, .006, .4, 1.14, -.068, M.screen, 0, 0, -.3);
  b.box(.08, .15, .05, .05, 1.06, .15, M.black, .4, .01, -.5); b.box(.12, .1, .1, -.45, 1.04, .1, M.pal0);
  b.box(.3, .35, .12, -.4, .17, .35, M.paper, .2);
}

export function shoppingBaskets(b, M, x, z) { for (let i = 0; i < 4; i++) { b.box(.42, .05, .3, x, .05 + i * .07, z, i % 2 ? M.pal2 : M.pal1, 0, .01); b.box(.46, .16, .34, x, .13 + i * .07, z, M.glassware, 0, .01); } }

// ---------------------------------------------------------------- coffee shop
export function espressoMachine(b, M) {
  b.box(.72, .42, .5, 0, .21, 0, M.chrome, 0, .02); b.box(.7, .06, .48, 0, .45, 0, M.black, 0, .01);
  for (const x of [-.18, .18]) { b.box(.12, .1, .14, x, .17, .3, M.chrome, 0, .01); b.beam([x - .05, .12, .36], [x + .05, .12, .36], .012, M.black); b.cyl(.018, .1, x, .07, .3, M.chrome, .018, 10); }
  b.box(.6, .05, .14, 0, .34, .3, M.black); for (let i = 0; i < 5; i++) b.cyl(.012, .02, -.24 + i * .12, .36, .3, i === 2 ? M.logoGlow : M.plastic, .012, 8);
  for (let i = 0; i < 8; i++) b.cyl(.03, .06, -.28 + (i % 4) * .18, .51, -.12 + Math.floor(i / 4) * .2, M.porcelain, .035, 12);
  b.beam([.36, .3, .2], [.5, .05, .28], .008, M.chrome);
}

export function grinder(b, M) { b.box(.2, .3, .24, 0, .15, 0, M.black, 0, .02); b.lathe([[0, .3], [.07, .3], [.11, .46], [.11, .52], [0, .52]], 0, 0, 0, M.clearBottle, 16); b.box(.08, .06, .06, 0, .1, .14, M.plastic); }

export function pastryCase(b, M, { w = 1.3 } = {}) {
  b.box(w, .04, .5, 0, .02, 0, M.steel); b.box(w, .5, .5, 0, .29, 0, M.glassware, 0, .01);
  for (const s of [-1, 1]) b.box(.02, .5, .5, s * (w / 2 - .01), .29, 0, M.steel);
  b.box(w, .02, .5, 0, .54, 0, M.steel);
  const r = rng(11);
  for (let y of [.05, .3]) { b.box(w - .06, .012, .42, 0, y, 0, M.steel); for (let i = 0; i < 10; i++) { const m = [M.leather, M.pal4, M.pal0, M.pal3][Math.floor(r() * 4)]; const x = -w / 2 + .1 + r() * (w - .2), z = -.14 + Math.floor(r() * 3) * .14; r() > .5 ? b.sphere(.045, x, y + .04, z, m, 1, .65, 1, 10) : b.box(.08, .035, .07, x, y + .025, z, m, r(), .01); } }
}

export function ceilingFan(b, M, anim, x, yCeil, z) {
  b.cyl(.06, .4, x, yCeil - .2, z, M.bronze, .05, 14);
  const fan = new THREE.Group(); fan.position.set(x, yCeil - .45, z); fan.name = 'Ceiling fan';
  fan.add(new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .14, 18), M.bronze));
  for (let i = 0; i < 4; i++) { const blade = new THREE.Mesh(new THREE.BoxGeometry(.6, .012, .13), M.walnut); blade.position.set(Math.cos(i * PI / 2) * .4, -.04, Math.sin(i * PI / 2) * .4); blade.rotation.y = -i * PI / 2; blade.rotation.z = .1; blade.castShadow = true; fan.add(blade); }
  b.object(fan); anim.fans.push(fan);
}

// ---------------------------------------------------------------- guest room
export function bed(b, M, { w = 1.8, l = 2.05 } = {}) {
  b.box(w, .32, l, 0, .22, 0, M.walnut, 0, .01);
  b.box(w - .02, .25, l - .02, 0, .5, 0, M.linen, 0, .04);
  b.box(w + .08, .18, l * .72, 0, .67, .12, M.duvet, 0, .08);
  b.box(w + .1, .04, .3, 0, .705, -.46, M.duvet, 0, .02);
  b.box(w + .06, .06, .55, 0, .66, .55, M.teal, 0, .025);
  for (const s of [-1, 1]) { b.box(.72, .2, .42, s * .44, .74, -.72, M.duvet, 0, .08, -.5); b.box(.6, .16, .34, s * .44, .7, -.5, M.duvet, 0, .07, -.35); }
  b.box(.45, .45, .13, 0, .9, -.78, M.rust, .1, .05, -.3);
}

export function headboard(b, M, { w = 2.8, h = 1.3 } = {}) {
  b.box(w, h, .06, 0, h / 2, 0, M.oak, 0, .005);
  for (let i = 0; i < 4; i++) b.box(w / 4 - .05, h - .35, .07, -w / 2 + w / 8 + i * w / 4, (h + .05) / 2, .035, M.sand, 0, .03);
  b.box(w, .04, .12, 0, h + .02, .03, M.oak);
}

export function nightstand(b, M) { b.box(.55, .5, .45, 0, .25, 0, M.walnut, 0, .008); b.box(.5, .005, .4, 0, .25, .23, M.brass); b.box(.1, .015, .01, 0, .38, .23, M.brass); b.box(.1, .015, .01, 0, .14, .23, M.brass); }

export function desk(b, M, { w = 1.6 } = {}) {
  b.box(w, .04, .6, 0, .74, 0, M.walnut, 0, .005);
  for (const s of [-1, 1]) b.box(.04, .72, .56, s * (w / 2 - .02), .36, 0, M.walnut);
  b.box(.4, .3, .5, -w / 2 + .25, .57, 0, M.walnut); b.box(.36, .005, .02, -w / 2 + .25, .5, .26, M.brass);
  b.box(.36, .25, .005, .1, .89, -.15, M.black, 0, 0, -.15); b.box(.34, .23, .004, .1, .89, -.146, M.screen, 0, 0, -.15);
  b.box(.02, .005, .3, .5, .765, 0, M.paper); b.cyl(.04, .09, -.3, .805, -.15, M.porcelain, .045, 14);
  b.box(.3, .02, .22, .1, .77, .08, M.pal7);
}

export function wardrobe(b, M, { w = 1.6, h = 2.4 } = {}) {
  b.box(w, h, .6, 0, h / 2, 0, M.oak, 0, .005);
  for (let i = 1; i < 3; i++) b.box(.008, h - .1, .01, -w / 2 + i * w / 3, h / 2, .305, M.bronze);
  for (let i = 0; i < 3; i++) b.box(.02, .4, .02, -w / 2 + w / 6 + i * w / 3 + .12, h / 2, .315, M.brass);
}

export function tvScreen(b, M, screenMat, x, y, z, ry, { w = 1.4, h = .8 } = {}) { wallScreen(b, M, screenMat, x, y, z, { w, h, ry }); }

export function minibar(b, M) { b.box(.55, .55, .5, 0, .275, 0, M.black, 0, .01); b.box(.5, .4, .005, 0, .3, .25, M.steelDark); }

export function luggageRack(b, M) { for (const s of [-1, 1]) { b.beam([s * .3, 0, -.2], [s * .3, .5, .2], .012, M.walnut); b.beam([s * .3, 0, .2], [s * .3, .5, -.2], .012, M.walnut); } for (const z of [-.2, 0, .2]) b.box(.7, .02, .05, 0, .5, z, M.leather); }

/** Pleated curtain panel with a tiny vertex-shader sway. Returns the mesh; registered on anim.curtains. */
let curtainMat = null;
export function curtainMaterial(M) {
  if (curtainMat) return curtainMat;
  const mat = M.curtain; // shared: one uTime uniform drives every curtain
  mat.userData.uTime = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 float hang = clamp(0.5 - position.y / 3.3, 0.0, 1.0);
 transformed.z += (sin(uTime * 1.3 + position.x * 9.0) * 0.035 + sin(uTime * 0.7 + position.y * 1.5) * 0.015) * hang;
 transformed.x += sin(uTime * 0.9 + position.y * 1.2) * 0.012 * hang;`);
  };
  mat.customProgramCacheKey = () => 'interior-curtain';
  curtainMat = mat; return mat;
}
export function curtain(M, anim, { w = 1.0, h = 3.3, pleats = 7 } = {}) {
  const segX = 28, segY = 20, geo = new THREE.PlaneGeometry(w, h, segX, segY), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = (pos.getX(i) / w + .5); pos.setZ(i, Math.sin(u * PI * 2 * pleats) * .05); }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, curtainMaterial(M)); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'Curtain';
  anim.curtains.push(mesh);
  return mesh;
}

// ---------------------------------------------------------------- screen textures (shared canvases)
export function consoleTexture() {
  return canvasTexture(512, 192, (ctx) => {
    ctx.fillStyle = '#0b1114'; ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = '#17323a'; ctx.fillRect(16, 110, 480, 66);
    ctx.strokeStyle = '#5ad3b3'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x < 480; x += 8) ctx.lineTo(16 + x, 150 - Math.abs(Math.sin(x / 37)) * 30); ctx.stroke();
    ctx.fillStyle = '#f3f6f4'; ctx.font = '700 54px "DM Sans", Arial, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('11.5', 24, 80); ctx.fillText('28:40', 200, 80); ctx.fillText('312', 392, 80);
    ctx.fillStyle = '#9fb3b0'; ctx.font = '500 20px Arial'; ctx.fillText('km/h', 24, 100); ctx.fillText('time', 200, 100); ctx.fillText('kcal', 392, 100);
  });
}

export function projectScreenTexture(title = 'LAKESIDE PAVILION', sub = 'Purbachal · Dhaka', mode = 'presentation') {
  return canvasTexture(1024, 576, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 576); g.addColorStop(0, mode === 'tv' ? '#2a3a4e' : '#10233a'); g.addColorStop(.6, mode === 'tv' ? '#7fa5bd' : '#214a6e'); g.addColorStop(1, '#0f2b3f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 576);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, 300, 1024, 276);
    ctx.fillStyle = '#d6e6ee'; for (let i = 0; i < 2; i++) { ctx.fillRect(360 + i * 140, 170, 90, 130); }
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(300, 290, 420, 16);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f6efe2'; ctx.font = '600 70px "Manrope", "DM Sans", Arial, sans-serif'; ctx.letterSpacing = '8px'; ctx.fillText(title, 512, 410);
    ctx.font = '400 32px "DM Sans", Arial, sans-serif'; ctx.letterSpacing = '4px'; ctx.fillStyle = '#cfe0e8'; ctx.fillText(sub, 512, 470);
    if (mode === 'tv') { ctx.font = '400 26px Arial'; ctx.fillStyle = '#eef3f5'; ctx.letterSpacing = '0px'; ctx.fillText('Welcome · স্বাগতম', 512, 530); }
  });
}

export function menuBoardTexture() {
  return textTexture(1024, 512, '#1e2624', [
    { text: 'LAKESIDE COFFEE', size: 58, y: 70, color: '#f2e5cf', weight: 600, spacing: 8 },
    { text: 'Espresso  180   ·   Flat white  260   ·   Cappuccino  260', size: 30, y: 170, color: '#d9d2c2' },
    { text: 'Masala cha  120   ·   Lemon cha  110   ·   Cold brew  290', size: 30, y: 230, color: '#d9d2c2' },
    { text: 'Pastries · Pitha · Sandwiches', size: 30, y: 300, color: '#d9d2c2' },
    { text: 'Freshly roasted in Dhaka', size: 26, y: 400, color: '#b9a98a', weight: 400 }
  ], (ctx, w) => { ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, w - 48, 464); });
}

export function signTexture(text, { bg = '#1d2a2a', color = '#f3e6cf', size = 110, w = 2048, h = 512, sub } = {}) {
  const lines = [{ text, size, y: sub ? h * .42 : h / 2, color, weight: 600, spacing: 12 }];
  if (sub) lines.push({ text: sub, size: size * .4, y: h * .72, color: '#c7b899', weight: 400, spacing: 6 });
  return textTexture(w, h, bg, lines);
}

export function artTexture(seed, hues = [200, 28, 160]) {
  const r = rng(seed);
  return canvasTexture(512, 384, (ctx) => {
    ctx.fillStyle = `hsl(${hues[0]} 20% 86%)`; ctx.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 9; i++) { ctx.fillStyle = `hsla(${hues[i % hues.length] + r() * 30} ${35 + r() * 30}% ${35 + r() * 40}% / ${.45 + r() * .4})`; ctx.beginPath(); ctx.ellipse(r() * 512, r() * 384, 40 + r() * 150, 30 + r() * 100, r() * PI, 0, PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(40,30,20,.5)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 250 + r() * 60); for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, 240 + Math.sin(x / 50 + seed) * 40 + r() * 20); ctx.stroke();
  });
}
