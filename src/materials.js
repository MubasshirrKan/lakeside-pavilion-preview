import * as THREE from 'three';

// Physically based material pass for the architecture. Replaces the flat
// colour fills with measured PBR sets (CC0 Poly Haven / ambientCG, converted
// to 1k WebP in public/textures/pbr) and real glass, bronze, aluminium and
// pool materials. Mesh UVs are projected in metres so textures read at true
// scale on the merged architecture geometry.

const PBR = '/textures/pbr/';

export async function loadPBR(loader, name, { tile = 1, anisotropy = 8, ao = false, metal = false } = {}) {
  const channels = ['color', 'normal', 'rough', ...(ao ? ['ao'] : []), ...(metal ? ['metal'] : [])];
  const maps = await Promise.all(channels.map(async channel => {
    try {
      const t = await loader.loadAsync(`${PBR}${name}-${channel}.webp`);
      t.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = anisotropy;
      t.name = `PBR ${name} ${channel}`; t.userData.mimeType = 'image/jpeg'; // opaque maps export as JPEG
      return [channel, t];
    } catch { return [channel, null]; }
  }));
  const set = Object.fromEntries(maps);
  return { map: set.color, normalMap: set.normal, roughnessMap: set.rough, aoMap: set.ao || null, metalnessMap: set.metal || null, tile };
}

// Dominant-axis planar projection in metres (same approach as ground-detail).
export function metreUVs(mesh, scale = 1) {
  const geometry = mesh.geometry;
  if (!geometry?.attributes.position) return;
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  const values = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * scale, y = position.getY(i) * scale, z = position.getZ(i) * scale;
    const nx = Math.abs(normal ? normal.getX(i) : 0), ny = Math.abs(normal ? normal.getY(i) : 1), nz = Math.abs(normal ? normal.getZ(i) : 0);
    if (ny >= nx && ny >= nz) { values[i * 2] = x; values[i * 2 + 1] = -z; }
    else if (nx > nz) { values[i * 2] = z; values[i * 2 + 1] = y; }
    else { values[i * 2] = x; values[i * 2 + 1] = y; }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(values, 2));
  if (!geometry.getAttribute('uv1')) geometry.setAttribute('uv1', geometry.getAttribute('uv'));
}

function interiorTexture() {
  // A warm lit interior seen through glass: ceiling band, downlights, a few
  // darker furniture silhouettes and a back wall. Used as map + emissiveMap.
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5a4330'); g.addColorStop(0.18, '#f1dcc0'); g.addColorStop(0.75, '#e3cdb0'); g.addColorStop(1, '#7a6148');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  for (let x = 30; x < 512; x += 110) { ctx.fillStyle = 'rgba(255,245,220,.95)'; ctx.beginPath(); ctx.ellipse(x, 22, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(70,52,40,.55)'; for (let i = 0; i < 7; i++) { const x = 20 + i * 72, h = 50 + (i % 3) * 25; ctx.fillRect(x, 230 - h, 40 + (i % 2) * 18, h); }
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 44, 512, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function addCaustics(material, { strength = 0.9, scale = 0.55 } = {}) {
  material.userData.caustics = { uTime: { value: 0 }, uStrength: { value: strength }, uScale: { value: scale } };
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = material.userData.caustics.uTime;
    shader.uniforms.uStrength = material.userData.caustics.uStrength;
    shader.uniforms.uScale = material.userData.caustics.uScale;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCausticPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCausticPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uStrength; uniform float uScale; varying vec3 vCausticPos;
        float causticNoise(vec2 p, float t){
          vec2 i = floor(p), f = fract(p); float m = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 n = vec2(float(x), float(y));
            vec2 o = fract(sin(vec2(dot(i + n, vec2(127.1, 311.7)), dot(i + n, vec2(269.5, 183.3)))) * 43758.5453);
            o = 0.5 + 0.45 * sin(t + 6.2831 * o);
            m = min(m, length(n + o - f));
          }
          return m;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 p = vCausticPos.xz * uScale;
          float c1 = causticNoise(p, uTime * 0.9);
          float c2 = causticNoise(p * 1.7 + 3.1, -uTime * 1.3);
          float c = pow(c1, 2.2) * 1.6 + pow(c2, 2.6) * 0.9;
          diffuseColor.rgb *= 1.0 + c * uStrength;
        }`);
  };
  material.customProgramCacheKey = () => 'caustics';
  return material;
}

export async function upgradeMaterials(model, renderer, { onProgress } = {}) {
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const [concrete, plaster, metal, patio, poolTiles, brushed] = await Promise.all([
    loadPBR(loader, 'white-concrete', { tile: 3.2, anisotropy, ao: true }),
    loadPBR(loader, 'plaster', { tile: 2.6, anisotropy }),
    loadPBR(loader, 'brushed-metal', { tile: 1.4, anisotropy, metal: true }),
    loadPBR(loader, 'patio-tiles', { tile: 2.4, anisotropy, ao: true }),
    loadPBR(loader, 'pool-tiles', { tile: 1.2, anisotropy, ao: true }),
    loadPBR(loader, 'brushed-concrete', { tile: 2.2, anisotropy, ao: true }),
  ]);
  const M = model.materials;
  const replace = (name, material) => {
    const old = M[name]; if (!old) return null;
    material.name = name; M[name] = material;
    model.root.traverse(o => {
      if (!o.isMesh) return;
      if (Array.isArray(o.material)) { o.material = o.material.map(m => (m === old ? material : m)); }
      else if (o.material === old) o.material = material;
    });
    return material;
  };
  const tune = (name, props) => { const m = M[name]; if (m) Object.assign(m, props); return m; };
  const applyMaps = (m, set, extra = {}) => { Object.assign(m, { map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, aoMap: set.aoMap }, extra); m.needsUpdate = true; return m; };

  // Metre-scale UVs on every architecture mesh that will carry a texture.
  const textured = new Set(['Interior floor plates', 'Interior ceilings', 'Lift and service core', 'Honed limestone', 'Light slab edges', 'Warm terrace stone', 'Champagne bronze', 'Dark mullions', 'Pool mosaics', 'Turquoise pool basin', 'Oiled timber', 'Linen curtains', 'Outdoor linen', 'Planting soil', 'Retail interior ochre', 'Retail interior sage', 'Retail interior teal']);
  model.root.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && textured.has(o.material.name)) metreUVs(o); });

  // White architectural concrete / limestone.
  applyMaps(M['Honed limestone'], concrete, { color: new THREE.Color(0xe9e5da), roughness: 0.82, metalness: 0, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.65 });
  M['Honed limestone'].bumpMap = null;
  applyMaps(M['Light slab edges'], plaster, { color: new THREE.Color(0xf4f2ec), roughness: 0.5, metalness: 0, normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 0.7 });
  // Roof deck / terrace stone.
  const terrace = M['Warm terrace stone']; if (terrace) { applyMaps(terrace, patio, { color: new THREE.Color(0xf3eee4), roughness: 0.82, normalScale: new THREE.Vector2(0.35, 0.35) }); terrace.bumpMap = null; }
  // Metals.
  const bronze = replace('Champagne bronze', new THREE.MeshStandardMaterial({ color: 0xa3845c, metalness: 1, roughness: 0.38, map: metal.map, normalMap: metal.normalMap, roughnessMap: metal.roughnessMap, metalnessMap: metal.metalnessMap, envMapIntensity: 1.1 }));
  if (bronze) bronze.normalScale.set(0.5, 0.5);
  replace('Dark mullions', new THREE.MeshStandardMaterial({ color: 0x31393d, metalness: 0.92, roughness: 0.34, map: metal.map, roughnessMap: metal.roughnessMap, envMapIntensity: 1.0 }));
  // Glass: tinted, reflective, transparent so the interior floor plates show through.
  const glass = replace('Blue low-e glazing', new THREE.MeshPhysicalMaterial({ color: 0x3d6a80, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.7, envMapIntensity: 1.5, reflectivity: 1, ior: 1.52, specularIntensity: 1, side: THREE.FrontSide, depthWrite: true }));
  replace('Glazing variation', new THREE.MeshPhysicalMaterial({ color: 0x4f7f92, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.64, envMapIntensity: 1.45, reflectivity: 1, ior: 1.52, side: THREE.FrontSide, depthWrite: true }));
  replace('Blue balcony glass', new THREE.MeshPhysicalMaterial({ color: 0xd6ecef, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.28, envMapIntensity: 1.6, reflectivity: 1, side: THREE.DoubleSide, depthWrite: false }));
  // Lit interiors seen through glass.
  const interior = interiorTexture();
  const warm = M['Warm interiors']; if (warm) { warm.map = interior; warm.emissiveMap = interior; warm.emissive.setHex(0xffd9ad); warm.color.setHex(0xffffff); warm.roughness = 0.9; warm.map.repeat.set(1, 1); warm.needsUpdate = true; }
  tune('Architectural lighting', { emissive: new THREE.Color(0xffd29a), roughness: 0.4 });
  // Timber, fabrics, soil.
  tune('Oiled timber', { roughness: 0.62, color: new THREE.Color(0x8a7257) });
  const fabricNormal = await loader.loadAsync(`${PBR}fabric-normal.webp`).catch(() => null);
  if (fabricNormal) { fabricNormal.wrapS = fabricNormal.wrapT = THREE.RepeatWrapping; fabricNormal.repeat.set(2.5, 2.5); for (const n of ['Linen curtains', 'Outdoor linen']) tune(n, { normalMap: fabricNormal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95 }); }
  tune('Planting soil', { map: brushed.map, roughnessMap: brushed.roughnessMap, color: new THREE.Color(0x4a4433), roughness: 1 });
  tune('Interior floor plates', { color: new THREE.Color(0x6f6a62), roughness: 0.8, map: brushed.map, roughnessMap: brushed.roughnessMap });
  tune('Interior ceilings', { color: new THREE.Color(0x2a2522), roughness: 0.95 });
  tune('Lift and service core', { color: new THREE.Color(0x4a4742), roughness: 0.9, map: plaster.map, normalMap: plaster.normalMap });
  // Pools: mosaic tiles with animated caustics under the water.
  for (const name of ['Pool mosaics', 'Turquoise pool basin']) {
    const m = M[name]; if (!m) continue;
    applyMaps(m, poolTiles, { color: new THREE.Color(name === 'Pool mosaics' ? 0x9fd2d8 : 0x8fcfd9), roughness: 0.35, metalness: 0, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 0.6 });
    addCaustics(m, { strength: name === 'Pool mosaics' ? 0.7 : 1.0 });
  }
  for (const name of ['Retail interior ochre', 'Retail interior sage', 'Retail interior teal']) tune(name, { roughness: 0.75, map: plaster.map, normalMap: plaster.normalMap });
  // Flat car colours etc. keep their values; roads/grass are handled by ground-detail.
  onProgress?.();
  return {
    glass,
    update(dt) { for (const name of ['Pool mosaics', 'Turquoise pool basin']) { const c = M[name]?.userData.caustics; if (c) c.uTime.value += dt; } },
    setGlow(glow) {
      if (M['Warm interiors']) M['Warm interiors'].emissiveIntensity = glow;
      if (M['Architectural lighting']) M['Architectural lighting'].emissiveIntensity = Math.max(0.35, glow * 1.3);
      for (const name of ['Retail interior ochre']) if (M[name]) M[name].emissiveIntensity = 0.1 + glow * 0.25;
      if (M['Retail signs']) M['Retail signs'].emissiveIntensity = 0.3 + glow * 0.6;
    },
  };
}
