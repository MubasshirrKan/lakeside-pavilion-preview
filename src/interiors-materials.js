import * as THREE from 'three';
import { canvasTexture, rng } from './interiors-kit.js';

// Material library for the furnished interiors. Materials are created
// synchronously with plausible flat colours and upgraded in place once the CC0
// PBR sets under /textures/pbr/ have loaded (see loadInteriorTextures()).

const TEX_BASE = '/textures/pbr/';
const SETS = {
  parquet: ['color', 'normal', 'rough', 'ao'],
  marble: ['color', 'normal', 'rough', 'ao'],
  'floor-tiles': ['color', 'normal', 'rough', 'ao'],
  plaster: ['color', 'normal', 'rough'],
  leather: ['color', 'normal', 'rough'],
  fabric: ['normal', 'rough', 'ao'],
  'brushed-metal': ['color', 'normal', 'rough', 'metal'],
  'white-concrete': ['color', 'normal', 'rough', 'ao']
};

let textures = null, texturePromise = null, library = null;

export function interiorTextures() { return textures; }

/** Loads every PBR set once; resolves to { setName: { color, normal, rough, ao, metal } }. */
export function loadInteriorTextures() {
  if (texturePromise) return texturePromise;
  const loader = new THREE.TextureLoader();
  texturePromise = (async () => {
    const out = {};
    await Promise.all(Object.entries(SETS).map(async ([name, channels]) => {
      out[name] = {};
      await Promise.all(channels.map(async (ch) => {
        try {
          const t = await loader.loadAsync(`${TEX_BASE}${name}-${ch}.webp`);
          t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
          if (ch === 'color') t.colorSpace = THREE.SRGBColorSpace;
          if (ch === 'ao') t.channel = 0;
          out[name][ch] = t;
        } catch (e) { /* missing channel: material keeps its flat fallback */ }
      }));
    }));
    textures = out;
    if (library) applyTextures(library);
    return out;
  })();
  return texturePromise;
}

function applyTextures(lib) {
  for (const m of Object.values(lib)) {
    const set = m.userData.pbr && textures?.[m.userData.pbr];
    if (!set) continue;
    const use = m.userData.channels || ['color', 'normal', 'rough', 'ao', 'metal'];
    if (set.color && use.includes('color')) m.map = set.color;
    if (set.normal && use.includes('normal')) { m.normalMap = set.normal; m.normalScale = new THREE.Vector2(m.userData.normalScale ?? 1, m.userData.normalScale ?? 1); }
    if (set.rough && use.includes('rough')) { m.roughnessMap = set.rough; m.roughness = m.userData.roughMul ?? 1; }
    if (set.ao && use.includes('ao')) { m.aoMap = set.ao; m.aoMapIntensity = .9; }
    if (set.metal && use.includes('metal')) m.metalnessMap = set.metal;
    m.needsUpdate = true;
  }
}

function oakCanvas(dark = false) {
  const r = rng(dark ? 41 : 17);
  return canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = dark ? '#5a4030' : '#b48d62'; ctx.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 12; j++) {
      const l = dark ? 24 + r() * 8 : 54 + r() * 10;
      ctx.fillStyle = `hsl(${dark ? 22 : 32} ${dark ? 30 : 36}% ${l}%)`; ctx.fillRect(j * 86, 0, 85, 1024);
      for (let k = 0; k < 90; k++) {
        ctx.strokeStyle = `rgba(${dark ? '20,10,4' : '80,50,22'},${r() * .14})`; ctx.lineWidth = .6 + r() * 1.4;
        ctx.beginPath(); const x = j * 86 + r() * 85; ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 6 - r() * 12, 300, x - 6 + r() * 12, 640, x + 3 - r() * 6, 1024); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40,24,10,.35)'; ctx.fillRect(j * 86, 0, 1, 1024);
    }
  }, { repeat: [1, 1] });
}

function carpetCanvas() {
  const r = rng(99);
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#7d7466'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i++) { ctx.fillStyle = r() > .5 ? 'rgba(220,210,190,.18)' : 'rgba(60,52,44,.2)'; ctx.fillRect(r() * 512, r() * 512, 2, 2); }
    ctx.strokeStyle = 'rgba(170,120,90,.35)'; ctx.lineWidth = 10; ctx.strokeRect(24, 24, 464, 464);
    ctx.strokeStyle = 'rgba(60,80,90,.35)'; ctx.lineWidth = 4; ctx.strokeRect(48, 48, 416, 416);
  }, { repeat: [1, 1] });
}

function carpetTileCanvas() {
  const r = rng(23);
  return canvasTexture(512, 512, (ctx) => {
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const l = 40 + r() * 6, hue = 34 + r() * 8; ctx.fillStyle = `hsl(${hue} 9% ${l}%)`; ctx.fillRect(tx * 256, ty * 256, 256, 256);
      for (let i = 0; i < 7000; i++) { ctx.fillStyle = r() > .5 ? `rgba(230,220,205,${.05 + r() * .12})` : `rgba(30,26,22,${.05 + r() * .14})`; ctx.fillRect(tx * 256 + r() * 256, ty * 256 + r() * 256, 1 + r() * 2, 1 + r() * 2); }
      ctx.fillStyle = 'rgba(20,18,16,.25)'; ctx.fillRect(tx * 256, ty * 256, 256, 1); ctx.fillRect(tx * 256, ty * 256, 1, 256);
    }
  }, { repeat: [1, 1] });
}
export { carpetTileCanvas };

function beltCanvas() {
  return canvasTexture(64, 256, (ctx) => {
    ctx.fillStyle = '#1b1d1f'; ctx.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 32) { ctx.fillStyle = '#2b2e31'; ctx.fillRect(0, y, 64, 6); ctx.fillStyle = '#121314'; ctx.fillRect(0, y + 6, 64, 2); }
    for (let i = 0; i < 400; i++) { ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(Math.random() * 64, Math.random() * 256, 1, 1); }
  }, { repeat: [1, 4] });
}

export function interiorMaterials() {
  if (library) return library;
  const std = (name, opts, userData = {}) => { const m = new THREE.MeshStandardMaterial({ name, ...opts }); Object.assign(m.userData, userData); return m; };
  const phys = (name, opts, userData = {}) => { const m = new THREE.MeshPhysicalMaterial({ name, ...opts }); Object.assign(m.userData, userData); return m; };
  const oakTex = oakCanvas(false), walnutTex = oakCanvas(true), beltTex = beltCanvas();
  const lib = {
    // surfaces with PBR sets
    plaster: std('Warm plaster walls', { color: 0xe9e3d7, roughness: .92 }, { pbr: 'plaster', channels: ['normal', 'rough'], uvScale: 1.2, normalScale: .35, roughMul: .95 }),
    ceiling: std('Painted ceiling', { color: 0xf1ede5, roughness: .95 }, { pbr: 'plaster', channels: ['normal'], uvScale: 1.5, normalScale: .2 }),
    parquet: std('Herringbone oak parquet', { color: 0xcdb38f, roughness: .62 }, { pbr: 'parquet', channels: ['color', 'normal', 'ao'], uvScale: 1.5, normalScale: .6 }),
    marble: std('Honed marble floor', { color: 0xe8e1d2, roughness: .32 }, { pbr: 'marble', uvScale: 2, normalScale: .3, roughMul: .55 }),
    marbleTop: std('Polished marble counter', { color: 0xf0eadf, roughness: .22 }, { pbr: 'marble', uvScale: 1.2, normalScale: .2, roughMul: .4 }),
    tiles: std('Grey stone floor tiles', { color: 0xa9aaa6, roughness: .55 }, { pbr: 'floor-tiles', uvScale: 1.8, normalScale: .5, roughMul: .8 }),
    tilesWarm: std('Warm stone floor tiles', { color: 0xd3c7b3, roughness: .5 }, { pbr: 'floor-tiles', uvScale: 1.8, normalScale: .5, roughMul: .75 }),
    concrete: std('White architectural concrete', { color: 0xd8d2c6, roughness: .85 }, { pbr: 'white-concrete', uvScale: 2, normalScale: .5 }),
    leather: std('Cognac leather', { color: 0xa06a44, roughness: .55 }, { pbr: 'leather', uvScale: .6, normalScale: .8, roughMul: .9 }),
    leatherBlack: std('Black leather', { color: 0x2a2726, roughness: .5 }, { pbr: 'leather', uvScale: .6, normalScale: .8, roughMul: .85 }),
    leatherOlive: std('Olive leather', { color: 0x5c6246, roughness: .55 }, { pbr: 'leather', uvScale: .6, normalScale: .8, roughMul: .9 }),
    linen: std('Natural linen upholstery', { color: 0xd9cfbc, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    linenWhite: std("White table linen", { color: 0xf4f0e8, roughness: .9, side: THREE.DoubleSide }, { pbr: 'fabric', uvScale: .5, normalScale: .5 }),
    rust: std('Terracotta velvet', { color: 0x9e563c, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    olive: std('Olive bouclé', { color: 0x6a6f4e, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    teal: std('Deep teal textile', { color: 0x2f5a62, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    charcoal: std('Charcoal wool', { color: 0x3b3d40, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    sand: std('Sand wool upholstery', { color: 0xb9a688, roughness: .95 }, { pbr: 'fabric', uvScale: .5, normalScale: .7 }),
    duvet: std('White cotton duvet', { color: 0xf6f3ee, roughness: .9 }, { pbr: 'fabric', uvScale: .7, normalScale: .5 }),
    curtain: std('Sheer-lined curtain', { color: 0xcfc2ad, roughness: .95, side: THREE.DoubleSide }, { pbr: 'fabric', uvScale: .6, normalScale: .6 }),
    brass: std('Brushed brass', { color: 0xdcb974, roughness: .38, metalness: .95, envMapIntensity: 1.4 }, { pbr: 'brushed-metal', channels: ['normal', 'rough'], uvScale: .4, roughMul: .8, normalScale: .4 }),
    steel: std('Brushed stainless steel', { color: 0xdcdedf, roughness: .34, metalness: .8, envMapIntensity: 1.5 }, { pbr: 'brushed-metal', channels: ['normal'], uvScale: .5, normalScale: .25 }),
    steelDark: std('Gunmetal steel', { color: 0x70757a, roughness: .42, metalness: .85, envMapIntensity: 1.3 }, { pbr: 'brushed-metal', channels: ['normal'], uvScale: .5, normalScale: .25 }),
    // wood & misc without PBR sets
    oak: std('Natural oak joinery', { color: 0xffffff, roughness: .55, map: oakTex }, { uvScale: 1 }),
    walnut: std('Dark walnut veneer', { color: 0xffffff, roughness: .45, map: walnutTex }, { uvScale: 1 }),
    bronze: std('Dark bronze metalwork', { color: 0x4a403a, roughness: .45, metalness: .9, envMapIntensity: 1.3 }),
    black: std('Matte black', { color: 0x1d1f21, roughness: .6 }),
    rubber: std('Equipment rubber', { color: 0x202326, roughness: .92 }),
    plastic: std('Satin grey plastic', { color: 0x8c9094, roughness: .5 }),
    white: std('White lacquer', { color: 0xf3f0ea, roughness: .35 }),
    porcelain: std('White porcelain', { color: 0xf7f4ee, roughness: .18 }),
    paper: std('Printed paper', { color: 0xf5f1e6, roughness: .9 }),
    leaves: std('Interior foliage', { color: 0x3f6a33, roughness: .8, side: THREE.DoubleSide }),
    leavesLight: std('Interior foliage light', { color: 0x6a9440, roughness: .8, side: THREE.DoubleSide }),
    soil: std('Potting bark', { color: 0x3b2c22, roughness: 1 }),
    terracotta: std('Terracotta planter', { color: 0xa66a52, roughness: .85 }),
    stonePot: std('Stone planter', { color: 0xcdc6b8, roughness: .8 }),
    carpet: std('Patterned wool rug', { color: 0xffffff, roughness: 1, map: carpetCanvas() }, { }),
    glass: phys('Interior clear glazing', { color: 0xdbe9ec, transparent: true, opacity: .12, roughness: .1, metalness: 0, specularIntensity: .3, depthWrite: false, side: THREE.DoubleSide }),
    glassware: phys('Glassware', { color: 0xf0f6f6, transparent: true, opacity: .32, roughness: .06, metalness: 0, depthWrite: false }),
    mirror: phys('Silvered mirror', { color: 0xf4f6f8, metalness: 1, roughness: .03, envMapIntensity: 1.8 }),
    chrome: std('Polished chrome', { color: 0xe4e7ea, metalness: .95, roughness: .12, envMapIntensity: 1.5 }),
    // emissives (intensities are tuned per room; pendants/lamps are lerped for evening)
    downlight: std('Recessed LED downlight', { color: 0xfff1dc, emissive: 0xffe2bd, emissiveIntensity: 3.2, roughness: .4 }),
    cove: std('Cove LED strip', { color: 0xfff3e2, emissive: 0xffd9ad, emissiveIntensity: 1.6, roughness: .5 }),
    pendant: std('Pendant shade', { color: 0xf3e8d6, emissive: 0xffc98a, emissiveIntensity: .9, roughness: .7, side: THREE.DoubleSide }),
    bulb: std('Filament bulb', { color: 0xfff5e4, emissive: 0xffd8a0, emissiveIntensity: 2.4, roughness: .4 }),
    lampShade: std('Linen lamp shade', { color: 0xf3ead9, emissive: 0xffd2a0, emissiveIntensity: .6, roughness: .9, side: THREE.DoubleSide }),
    logoGlow: std('Backlit signage', { color: 0xfff0d8, emissive: 0xffe3bf, emissiveIntensity: 1.8, roughness: .5 }),
    belt: std('Treadmill belt', { color: 0xffffff, roughness: .85, map: beltTex }),
    // retail colour palette (varied packaging)
    pal0: std('Packaging ivory', { color: 0xeae2d2, roughness: .6 }),
    pal1: std('Packaging navy', { color: 0x2c3e5e, roughness: .55 }),
    pal2: std('Packaging sage', { color: 0x8aa08a, roughness: .6 }),
    pal3: std('Packaging coral', { color: 0xd27a5e, roughness: .6 }),
    pal4: std('Packaging mustard', { color: 0xcfa54a, roughness: .6 }),
    pal5: std('Packaging plum', { color: 0x5f3f5a, roughness: .55 }),
    pal6: std('Packaging sky', { color: 0x86b3cc, roughness: .55 }),
    pal7: std('Packaging charcoal', { color: 0x404448, roughness: .55 }),
    amber: phys('Amber bottle glass', { color: 0x8a4e1c, transparent: true, opacity: .8, roughness: .1 }),
    greenGlass: phys('Green bottle glass', { color: 0x2f5a3a, transparent: true, opacity: .8, roughness: .1 }),
    clearBottle: phys('Clear bottle', { color: 0xe6f2f2, transparent: true, opacity: .35, roughness: .05, depthWrite: false })
  };
  lib.carpet.map.repeat.set(1, 1); lib.carpet.userData.uvScale = 2.4;
  library = lib;
  if (textures) applyTextures(lib);
  return lib;
}
