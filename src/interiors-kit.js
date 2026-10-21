import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared low-level helpers for the furnished interiors: a geometry batcher that
// merges static parts per material, world-scale box UV projection so PBR tiles
// repeat at metre scale, and small canvas-texture utilities for signage/screens.

export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const _up = new THREE.Vector3(0, 1, 0);

/** Re-project UVs by dominant face normal so a texture tiles every `scale` metres in object space. */
export function boxUV(geo, scale = 1) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * Collects geometry per material and merges it into one mesh per material.
 * `sub()` lets furniture be authored in its own local frame and then placed.
 */
export class Builder {
  constructor(group, parent = null, origin = null) {
    this.group = group; this.parent = parent; this.origin = origin;
    this.batches = new Map(); this.objects = [];
  }
  push(m, geo) {
    if (!this.parent) {
      if (this.origin) geo.translate(-this.origin.x, -this.origin.y, -this.origin.z);
      if (m.userData.uvScale && !geo.userData.keepUV) boxUV(geo, m.userData.uvScale);
    }
    if (!this.batches.has(m)) this.batches.set(m, []);
    this.batches.get(m).push(geo);
  }
  /** Add geometry at (x,y,z) rotated `ry` about its own Y axis; optional `rx`/`rz` applied first. */
  add(geo, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    if (rx) geo.rotateX(rx); if (rz) geo.rotateZ(rz); if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    this.push(m, geo);
    return geo;
  }
  box(w, h, d, x, y, z, m, ry = 0, round = 0, rx = 0, rz = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, m, x, y, z, ry, rx, rz);
  }
  cyl(r, h, x, y, z, m, rTop = r, seg = 24, rx = 0, rz = 0, ry = 0) {
    return this.add(new THREE.CylinderGeometry(rTop, r, h, seg), m, x, y, z, ry, rx, rz);
  }
  sphere(r, x, y, z, m, sx = 1, sy = 1, sz = 1, seg = 14) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)); g.scale(sx, sy, sz);
    return this.add(g, m, x, y, z);
  }
  lathe(points, x, y, z, m, seg = 24) {
    const g = new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), seg);
    g.userData.keepUV = true; return this.add(g, m, x, y, z);
  }
  torus(r, tube, x, y, z, m, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.TorusGeometry(r, tube, 8, 24), m, x, y, z, ry, rx, rz);
  }
  /** Cylinder between two points (tubes, legs, rails). */
  beam(a, b, r = .025, m, seg = 10) {
    const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b), d = bv.clone().sub(av), len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()));
    const p = av.add(bv).multiplyScalar(.5);
    return this.add(g, m, p.x, p.y, p.z);
  }
  /** Author a sub-assembly in local coordinates, then place it at (x,y,z) with yaw ry. */
  sub(x, y, z, ry, fn) {
    const c = new Builder(this.group, this);
    fn(c);
    const mtx = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    for (const [m, gs] of c.batches) for (const g of gs) { g.applyMatrix4(mtx); this.push(m, g); }
    if (c.objects.length) {
      const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry;
      c.objects.forEach(o => grp.add(o));
      this.object(grp);
    }
    return c;
  }
  /** Keep an object separate (animated parts, lights). */
  object(o) {
    if (this.parent) this.objects.push(o); else { if (this.origin) o.position.sub(this.origin); this.group.add(o); }
    return o;
  }
  finish(prefix = '') {
    const meshes = [];
    for (const [m, gs] of this.batches) {
      const merged = mergeGeometries(gs, false);
      gs.forEach(g => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, m);
      mesh.name = `${prefix}${m.name}`;
      mesh.castShadow = !m.transparent; mesh.receiveShadow = true;
      this.group.add(mesh); meshes.push(mesh);
    }
    this.batches.clear();
    return meshes;
  }
}

/** Deterministic pseudo-random generator so layouts are stable between loads. */
export function rng(seed = 7) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function canvasTexture(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** Text panel texture: `lines` = [{ text, size, y, color, weight, font }]. */
export function textTexture(w, h, bg, lines, decorate) {
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    decorate?.(ctx, w, h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const l of lines) {
      ctx.fillStyle = l.color || '#f4ead8';
      ctx.font = `${l.weight || 500} ${l.size}px ${l.font || '"DM Sans", "Manrope", "Helvetica Neue", Arial, sans-serif'}`;
      if (l.spacing) ctx.letterSpacing = `${l.spacing}px`; else ctx.letterSpacing = '0px';
      ctx.fillText(l.text, l.x ?? w / 2, l.y);
    }
  });
}
