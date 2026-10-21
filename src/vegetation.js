import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Detailed instanced trees, palms, hedge foliage and far-distance impostors.
 * Photographic twig cards follow each original 3D scan's crown rather than a
 * billboard or geometric canopy approximation. All planting positions come
 * from the architectural model and are never moved here. */

// Visual planting categories (not botanical identifications):
// 0 spreading broadleaf shade tree, 1 compact rounded ornamental,
// 2 flame-tree-like flat umbrella crown with clustered flowers.
const TREE_IDS = ['island_tree_01', 'tree_small_02', 'jacaranda_tree'];
const CROWN_SPECS = [
  { centre: 3.25, radiusH: 2.22, radiusV: 1.52, depth: .94, card: .68, baseY: 3.1 },
  { centre: 3.18, radiusH: 1.6, radiusV: 1.28, depth: 1.05, card: .56, baseY: 3 },
  // The source scan is ~19.5 m tall; the crown samples are flattened into a
  // broad umbrella so the planted 6-7 m trees read as flame-tree-like.
  { centre: 12.8, radiusH: 10.4, radiusV: 4.3, depth: 1, card: 2.45, baseY: 11.5, flame: true },
];
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Shared wind clock. uWindAmp is zero when the visitor prefers reduced motion.
const wind = { uTime: { value: 0 }, uWindAmp: { value: reducedMotion ? 0 : 1 } };

export async function addRealisticVegetation(model, renderer) {
  completeReferencePlanting(model);
  assignFloweringAccents(model);
  const assets = await loadVegetationAssets(renderer);
  const group = new THREE.Group();
  group.name = 'Photographic 3D vegetation · Poly Haven CC0';
  model.landscape.add(group);
  let triangleCount = 0, leafClusters = 0;
  const instances = [];
  const addInstances = (geometry, material, name, selected, type, level) => {
    const instance = new THREE.InstancedMesh(geometry, material, selected.length);
    instance.name = name;
    instance.castShadow = true;
    instance.receiveShadow = true;
    const template = assets.templates[type][level];
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    selected.forEach((p, index) => {
      const scale = p.height / template.size.y;
      // Very subtle aspect and colour variation removes obvious asset repeats
      // without moving trees or changing the specified planting layout.
      const variation = hash(index + type * 317 + level * 739);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotation, 0);
      const spread = type === 2 ? 1.32 : p.y > 50 ? 1.07 : p.y > 5 ? 1.01 : 1.1;
      const subtype = index % 4;
      const widthVariant = [1.2, .93, 1.06, .88][subtype], depthVariant = [.92, 1.15, 1.06, .96][subtype];
      dummy.scale.set(scale * spread * widthVariant * (.94 + variation * .11), scale, scale * spread * depthVariant * (1.04 - variation * .08));
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
      if (type === 2) tint.setRGB(.96 + variation * .04, .95 + variation * .04, .93 + variation * .05);
      else {
        const fresh = p.y > 5 ? 1.08 : 1;
        tint.setRGB((.83 + variation * .15) * fresh, (.97 + variation * .03) * fresh, (.69 + variation * .14) * fresh);
      }
      instance.setColorAt(index, tint);
    });
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
    group.add(instance);
    instances.push(instance);
    triangleCount += (geometry.index?.count || geometry.attributes.position.count) / 3 * selected.length;
    return instance;
  };
  // Waterfront, pool-garden and rooftop planting are all priority views.
  const priority = p => p.y > 5 || (p.z > 59 && p.y < 5);
  for (let type = 0; type < 3; type++) for (let level = 0; level < 2; level++) {
    const template = assets.templates[type][level];
    const selected = model.treePlacements.filter(p => (p.type || 0) === type && (priority(p) ? 0 : 1) === level);
    if (!selected.length) continue;
    for (const part of template.parts) addInstances(part.geometry, part.material, part.material.name, selected, type, level);
    const count = Math.min(assets.crowns[type].points.length, level === 0 ? 1650 : type === 2 ? 1100 : 1040);
    // Flame-tree-like crowns come in an orange-red and a blue-violet variant.
    const variants = type === 2 ? [0, 1] : [0];
    for (const variant of variants) {
      const subset = type === 2 ? selected.filter(p => (p.variant || 0) === variant) : selected;
      if (!subset.length) continue;
      const foliage = makeCrown(assets.crowns[type].points.slice(0, count), type, level, template, variant);
      const material = makeLeafMaterial(type === 2 ? assets.flameAtlas : assets.atlas, type, variant);
      addInstances(foliage, material, `${TREE_IDS[type]} · layered 3D leaf sprays${variant ? ' · violet' : ''}`, subset, type, level);
      leafClusters += count * subset.length;
    }
  }
  const palms = addPalms(model, group, assets);
  triangleCount += palms.triangles;
  const hedge = addHedgeLeafDetail(model, group, assets.atlas, assets.hedgeMap);
  triangleCount += hedge.sprays * 2;
  const byType = [0, 1, 2].map(t => model.treePlacements.filter(p => (p.type || 0) === t).length);
  let farHidden = false;
  return {
    trees: model.treePlacements.length,
    palms: palms.count,
    treesByType: { spreadingBroadleaf: byType[0], compactOrnamental: byType[1], flameTreeLike: byType[2] },
    triangles: Math.round(triangleCount),
    leafClusters,
    strategy: 'Photographic leaf sprays, scan-shaped full-3D crowns, instanced textured trunks, instanced textured palms, vertex-shader wind',
    meshes: instances.length + palms.meshes + 1,
    hedgeLeafSprays: hedge.sprays,
    wind: reducedMotion ? 'disabled (prefers-reduced-motion)' : 'enabled',
    families: {
      spreadingGroundBroadleaf: model.treePlacements.filter(p => p.y < 5).length,
      compactRoofOrnamentals: model.treePlacements.filter(p => p.y > 50).length,
      densePodiumGardenTrees: model.treePlacements.filter(p => p.y >= 5 && p.y <= 50).length,
    },
    /** Advance the wind clock and do distance-based detail work. */
    update(dt, camera) {
      if (!reducedMotion && Number.isFinite(dt)) wind.uTime.value += Math.min(dt, .1);
      if (!camera) return;
      // Beyond 600 m (plan view) the ~0.5 m hedge sprays are sub-pixel; the
      // textured hedge cores still read as planting so nothing goes bald.
      // Tree crowns stay visible at every distance (client requirement).
      const far = camera.position.length() > 600;
      if (far !== farHidden) { farHidden = far; hedge.mesh.visible = !far; }
    },
  };
}

/** Cylindrical billboards for distant context woodland (hundreds to a few
 * thousand trees, one draw call). The type-0 tree template is rendered once
 * from the side and once from above into a 1024x512 atlas (two 512x512 views). */
export async function createTreeImpostors(renderer, placements) {
  const assets = await loadVegetationAssets(renderer);
  const texture = assets.impostorTexture || (assets.impostorTexture = bakeImpostorTexture(renderer, assets));
  const { aspect, topHeight } = texture.userData;
  // Geometry in "tree height = 1" units: a vertical card (part 0) plus a
  // horizontal card at crown height (part 1). Atlas: left half side view,
  // right half top view.
  const positions = [], uvs = [], parts = [], indices = [];
  const quad = (points, uv, part) => {
    const base = positions.length / 3;
    points.forEach((p, i) => { positions.push(...p); uvs.push(...uv[i]); parts.push(part); });
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const half = aspect / 2;
  quad([[-half, 0, 0], [half, 0, 0], [half, aspect, 0], [-half, aspect, 0]], [[0, 0], [.5, 0], [.5, 1], [0, 1]], 0);
  quad([[-half, topHeight, half], [half, topHeight, half], [half, topHeight, -half], [-half, topHeight, -half]], [[.5, 0], [1, 0], [1, 1], [.5, 1]], 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  geometry.setIndex(indices);
  const material = new THREE.MeshStandardMaterial({
    name: 'Context tree impostors', map: texture, alphaTest: .42, side: THREE.DoubleSide,
    roughness: 1, metalness: 0, color: 0xf2f6ea,
  });
  material.customProgramCacheKey = () => 'lp-impostor';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart;
varying float vImpostorFade;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  vec3 lpOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 lpOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  vec3 lpToCamera = cameraPosition - lpOrigin;
  float lpDistance = max(length(lpToCamera), 1e-4);
  float lpDown = lpToCamera.y / lpDistance;
  vec2 lpFlat = lpToCamera.xz;
  float lpFlatLength = length(lpFlat);
  lpFlat = lpFlatLength > 1e-4 ? lpFlat / lpFlatLength : vec2(0.0, 1.0);
  objectNormal = normalize(vec3(lpFlat.x * 0.45, 0.9, lpFlat.y * 0.45));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if (aPart < 0.5) {
    // Rotate the vertical card about Y so it faces the camera.
    transformed = vec3(position.x * lpFlat.y, position.y, -position.x * lpFlat.x);
    vImpostorFade = 1.0 - 0.85 * smoothstep(0.82, 0.98, lpDown);
  } else {
    vImpostorFade = smoothstep(0.22, 0.55, lpDown);
  }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vImpostorFade;`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
  diffuseColor.a *= vImpostorFade;`);
  };
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  mesh.name = `Context tree impostors · ${placements.length} trees`;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  placements.forEach((p, i) => {
    const h = p.height || 8;
    dummy.position.set(p.x, p.y || 0, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(h * (.9 + hash(i * 13) * .25), h, h * (.9 + hash(i * 13) * .25));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const v = hash(i * 29 + 5);
    tint.setRGB(.78 + v * .3, .9 + hash(i * 31) * .12, .66 + v * .22);
    mesh.setColorAt(i, tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  const root = new THREE.Group();
  root.name = 'Context woodland impostors';
  root.add(mesh);
  return {
    mesh: root,
    instanced: mesh,
    texture,
    count: placements.length,
    triangles: placements.length * 4,
    /** Facing is computed in the vertex shader from cameraPosition; nothing
     * per-frame is required, the hook is kept for API stability. */
    update(/* camera */) {},
  };
}

function hash(seed) {
  let n = (seed + 1) * 374761393;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Asset loading and scan templates (shared by the site planting and impostors)

let assetPromise = null;
function loadVegetationAssets(renderer) {
  if (assetPromise) return assetPromise;
  assetPromise = (async () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const [scenes, crowns, atlas, hedgeMap, flameAtlas] = await Promise.all([
      Promise.all(TREE_IDS.flatMap(id => ['optimized', 'lod'].map(lod => loader.loadAsync(`/models/${id}-${lod}.glb`)))),
      Promise.all(TREE_IDS.map(async id => {
        const response = await fetch(`/models/tree-${id}-crown.json`);
        if (!response.ok) throw new Error(`Tree crown ${id}: ${response.status}`);
        return response.json();
      })),
      new THREE.TextureLoader().loadAsync('/textures/tree-leaf-sprays-2k.webp'),
      new THREE.TextureLoader().loadAsync('/textures/tree-hedge-foliage.webp'),
      new THREE.TextureLoader().loadAsync('/textures/tree-flame-sprays.webp'),
    ]);
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    for (const texture of [atlas, flameAtlas]) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      preserveFoliageCoverage(texture);
    }
    hedgeMap.colorSpace = THREE.SRGBColorSpace;
    hedgeMap.wrapS = hedgeMap.wrapT = THREE.RepeatWrapping;
    hedgeMap.anisotropy = anisotropy;
    const templates = TREE_IDS.map((id, type) => [0, 1].map(level => prepareTemplate(scenes[type * 2 + level].scene, id, anisotropy)));
    // Release the source leaf geometry: its decimated triangular fragments are
    // not rendered, and the originals otherwise needlessly stay resident.
    for (const asset of scenes) asset.scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      if (/lea/i.test(mesh.material.name)) for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) mesh.material[key]?.dispose();
    });
    const palm = buildPalmTemplate(anisotropy);
    return { templates, crowns, atlas, hedgeMap, flameAtlas, palm, impostorTexture: null };
  })();
  assetPromise.catch(() => { assetPromise = null; });
  return assetPromise;
}

function prepareTemplate(scene, id, anisotropy) {
  scene.updateMatrixWorld(true);
  const bound = new THREE.Box3().setFromObject(scene);
  const size = bound.getSize(new THREE.Vector3()), center = bound.getCenter(new THREE.Vector3());
  const parts = [];
  let leafTransform = null;
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (/lea/i.test(mesh.material.name)) { leafTransform = mesh.matrixWorld.clone(); return; }
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.translate(-center.x, -bound.min.y, -center.z);
    const material = mesh.material.clone();
    material.name = `CC0 ${id} · textured bark`;
    material.transparent = false;
    material.opacity = 1;
    material.alphaTest = 0;
    material.depthWrite = true;
    material.roughness = .91;
    material.side = THREE.FrontSide;
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (material[key]) { material[key].anisotropy = anisotropy; material[key].userData.mimeType = 'image/jpeg'; }
    parts.push({ geometry, material });
  });
  return { parts, leafTransform: leafTransform || new THREE.Matrix4(), center, minY: bound.min.y, size };
}

// ---------------------------------------------------------------------------
// Wind

/** Vertex-shader wind. Geometry must carry `aWind` (xyz: anchor point in
 * object space shared by every vertex of a leaf card or frond so cards keep
 * their shape; w: 0-1 weight, zero at the trunk). Amplitude is in metres and
 * is divided by the instance scale so every tree sways by the same distance. */
function applyWind(material, amplitude) {
  material.customProgramCacheKey = () => `lp-wind:${amplitude}`;
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWindAmp = wind.uWindAmp;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aWind;
uniform float uTime;
uniform float uWindAmp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
#ifdef USE_INSTANCING
  mat4 lpModel = modelMatrix * instanceMatrix;
#else
  mat4 lpModel = modelMatrix;
#endif
  vec3 lpAnchor = (lpModel * vec4(aWind.xyz, 1.0)).xyz;
  float lpScale = max(length(lpModel[1].xyz), 1e-3);
  float lpA = sin(uTime * 1.25 + lpAnchor.x * 0.31 + lpAnchor.z * 0.17);
  float lpB = sin(uTime * 2.9 + lpAnchor.z * 0.83 - lpAnchor.x * 0.47 + lpAnchor.y * 0.6 + lpA * 1.3);
  vec3 lpSway = vec3(lpA * 0.75 + lpB * 0.35, lpB * 0.22, lpA * 0.45 - lpB * 0.4);
  transformed += lpSway * (${amplitude.toFixed(4)} * uWindAmp * aWind.w / lpScale);
}`);
  };
  return material;
}

// ---------------------------------------------------------------------------
// Planting completion and flowering accents

function completeReferencePlanting(model) {
  if (model.referenceCanopiesCompleted) return;
  model.referenceCanopiesCompleted = true;
  const placements = model.treePlacements;
  let serial = placements.length;
  const add = (x, y, z, height, type = 0, spacing = 2.4) => {
    if (placements.some(p => Math.abs(p.y - y) < 2 && Math.hypot(p.x - x, p.z - z) < spacing)) return;
    placements.push({ x, y, z, height, rotation: hash(serial++ * 17) * Math.PI * 2, type });
  };
  // Closely planted tree belts on both entrance islands, as opposed to four
  // disconnected trees in exposed grass. Keep every trunk inside the island.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) add(side * (15 + (i % 2 ? -.8 : .8)), 1.22, -97 + i * 3.9, 5.3 + hash(i + 80) * 1.4, i % 3 ? 0 : 1, 2.5);
    // Informal groves in the landscaped pockets outside the entrance belts,
    // avoiding the marked parking bays adjacent to the rear drive.
    for (const [x, z, h] of [[23, -88, 6.2], [26, -82, 5.8], [24, -74, 6.6], [24, -63, 5.6], [32, -85, 6.8], [34, -69, 6.1], [58, -73, 7]]) add(side * x, .85, z, h, 0, 3.2);
    // A staggered third layer fills the wooded side border without moving its
    // road edge. Irregular spacing/widths avoid regimented duplicate trees.
    for (let i = 0; i < 18; i++) add(side * (91.5 + Math.sin(i * 2.1) * 1.3), .7, -94 + i * 8.5, 6.7 + hash(i + 15) * 2.8, i % 4 ? 0 : 1, 3.3);
  }
  // Expand the existing curved roof-end tree bands into connected ornamental
  // canopies. Geometry/planted-bed boundaries remain in the main model.
  const roofY = placements.find(p => p.y > 78)?.y;
  if (roofY) {
    for (const cx of [-35, 35]) {
      for (const [dx, z] of [[-11, 9], [-8, 12], [-3, 13], [3, 13], [8, 12], [11, 9], [-11, -28], [11, -28]]) add(cx + dx, roofY, z, 3.7 + hash(serial) * .75, 1, 2.2);
    }
  }
}

/** Flame-tree-like accents replace a deterministic subset of the ground-level
 * trees that stand inside the site (arrival forecourt ends and waterfront),
 * never in the roadside/perimeter belts. Only about a dozen trees qualify, so
 * every third one is used (four accents). Positions and heights are untouched. */
function assignFloweringAccents(model) {
  if (model.floweringAccentsAssigned) return;
  model.floweringAccentsAssigned = true;
  const candidates = model.treePlacements.filter(p => p.y < 5 && Math.abs(p.x) < 80 && (p.z > -60 || p.z > 55));
  candidates.sort((a, b) => a.z - b.z || a.x - b.x);
  let flowering = 0;
  candidates.forEach((p, index) => {
    if (index % 3 !== 1) return;
    p.type = 2;
    p.variant = flowering % 3 === 2 ? 1 : 0;
    flowering++;
  });
}

// ---------------------------------------------------------------------------
// Tree crowns

function makeLeafMaterial(atlas, type, variant) {
  const material = new THREE.MeshStandardMaterial({
    name: `Photographic leaf sprays · ${TREE_IDS[type]}${variant ? ' violet' : ''}`,
    map: atlas,
    color: type === 2 ? 0xffffff : 0xf0fff1,
    roughness: .83,
    metalness: 0,
    side: THREE.DoubleSide,
    alphaTest: .2,
    alphaToCoverage: false,
    transparent: false,
    depthWrite: true,
    vertexColors: true,
    envMapIntensity: 1.05,
  });
  // Slight ambient leaf transmission prevents the unlit undersides becoming
  // black. The full direct light and leaf/branch shadows remain PBR shaded.
  if (type === 2) material.emissive.setRGB(.2, .17, .09); else material.emissive.setRGB(.14, .23, .065);
  material.emissiveMap = atlas;
  material.emissiveIntensity = .22;
  material.dithering = true;
  return applyWind(material, .075);
}

function makeCrown(points, type, level, template, variant = 0) {
  const spec = CROWN_SPECS[type];
  const { leafTransform: transform, center, minY, size } = template;
  const positions = [], normals = [], uvs = [], colors = [], winds = [], indices = [];
  const p = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const normal = new THREE.Vector3(), radial = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const origin = new THREE.Vector3(center.x, minY, center.z);
  const crownBase = new THREE.Vector3(0, spec.baseY, 0);
  for (let i = 0; i < points.length; i++) {
    p.fromArray(points[i]).applyMatrix4(transform).sub(origin);
    if (i % 4 !== 0) {
      // Healthy rounded broadleaf crowns, layered over the scanned branching
      // structure. Individually oriented photographic sprays preserve fine
      // silhouette detail rather than enclosing the tree in a solid blob.
      const theta = hash(i * 71 + type * 59) * Math.PI * 2;
      const vertical = hash(i * 37 + 31) * 2 - 1;
      const radialLength = Math.cbrt(hash(i * 43 + 17));
      const radius = Math.sqrt(1 - vertical * vertical) * radialLength;
      const lobes = 1 + .105 * Math.sin(theta * 5 + vertical * 4) + .07 * Math.cos(theta * 3 - vertical * 6);
      p.set(Math.cos(theta) * radius * spec.radiusH * lobes, spec.centre + vertical * radialLength * spec.radiusV, Math.sin(theta) * radius * spec.radiusH * spec.depth * lobes);
    } else if (spec.flame) {
      // Flatten the scanned samples into the umbrella shape.
      p.y = spec.centre + (p.y - 10.9) * .72;
    }
    const yaw = hash(i * 7 + type * 31) * Math.PI * 2;
    const pitch = (hash(i * 9 + 93) - .5) * 1.5;
    const roll = (hash(i * 11 + 62) - .5) * 1.6;
    const height = spec.card * (.78 + hash(i * 17) * .42) * (level ? 1.12 : 1);
    const width = height * .92;
    let x0, x1, y0, y1;
    if (spec.flame) {
      // 4x2 atlas: row 0 orange-red flowering sprays, row 1 = two leaf-only
      // sprays then two violet flowering sprays. Flowers favour the upper and
      // outer crown as on a real flowering canopy.
      const outer = THREE.MathUtils.clamp((p.y - spec.centre) / spec.radiusV * .5 + .5, 0, 1);
      const flowerChance = .18 + outer * .55;
      const flowers = hash(i * 13 + 7) < flowerChance;
      const tile = flowers ? (variant ? 6 + (i % 2) : i % 4) : 4 + (i % 2);
      x0 = (tile % 4) / 4; x1 = x0 + .25;
      y1 = 1 - Math.floor(tile / 4) / 2; y0 = y1 - .5;
    } else {
      const tile = i % 16;
      x0 = (tile % 4) / 4; x1 = x0 + .25;
      // TextureLoader flips the image; the atlas rows are top-to-bottom.
      y1 = 1 - Math.floor(tile / 4) / 4; y0 = y1 - .25;
    }
    const tint = spec.flame
      ? new THREE.Color().setRGB(.93 + hash(i * 23) * .07, .92 + hash(i * 5) * .08, .9 + hash(i * 3) * .1)
      : new THREE.Color().setHSL(.235 + hash(i * 23) * .035, .14, .82 + hash(i * 5) * .13);
    const windWeight = THREE.MathUtils.clamp((p.y / size.y - .25) / .55, 0, 1) * (.6 + .4 * Math.min(1, p.length() / spec.radiusH));
    // Three-dimensional crossed sprays retain foliage from above, below and
    // side-on; these are small branch clusters, never whole-tree billboards.
    for (let plane = 0; plane < 2; plane++) {
      quaternion.setFromEuler(new THREE.Euler(pitch + plane * .68, yaw + plane * 1.5708, roll));
      u.set(width * .5, 0, 0).applyQuaternion(quaternion);
      v.set(0, height * .5, 0).applyQuaternion(quaternion);
      normal.set(0, 0, 1).applyQuaternion(quaternion);
      radial.copy(p).sub(crownBase).normalize();
      if (normal.dot(radial) < 0) normal.negate();
      normal.multiplyScalar(.45).addScaledVector(radial, .55).normalize();
      const base = positions.length / 3;
      for (const [a, b, tx, ty] of [[-1, -1, x0, y0], [1, -1, x1, y0], [1, 1, x1, y1], [-1, 1, x0, y1]]) {
        positions.push(p.x + a * u.x + b * v.x, p.y + a * u.y + b * v.y, p.z + a * u.z + b * v.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(tx, ty);
        colors.push(tint.r, tint.g, tint.b);
        winds.push(p.x, p.y, p.z, windWeight);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aWind', new THREE.Float32BufferAttribute(winds, 4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Ordinary mipmaps average fine leaf alpha to < alphaTest, making distant
 * trees look bare. Preserve coverage per level so plan-view crowns stay green.
 * Works for any power-of-two aspect (square atlases, 2:1 and 3:2 sheets). */
function preserveFoliageCoverage(texture) {
  const source = document.createElement('canvas');
  source.width = texture.image.width; source.height = texture.image.height;
  const sourceCtx = source.getContext('2d', { willReadFrequently: true });
  sourceCtx.drawImage(texture.image, 0, 0);
  const base = sourceCtx.getImageData(0, 0, source.width, source.height);
  let occupied = 0;
  // Pad transparent texels with the mean leaf colour so boosted-alpha mip
  // texels never show as black squares (transparent pixels are stored black).
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < base.data.length; i += 4) if (base.data[i + 3] > 51) { occupied++; r += base.data[i]; g += base.data[i + 1]; b += base.data[i + 2]; }
  if (occupied) { r = Math.round(r / occupied); g = Math.round(g / occupied); b = Math.round(b / occupied); for (let i = 0; i < base.data.length; i += 4) if (base.data[i + 3] <= 51) { base.data[i] = r; base.data[i + 1] = g; base.data[i + 2] = b; } sourceCtx.putImageData(base, 0, 0); }
  const coverage = occupied / (source.width * source.height);
  const mips = [source];
  let w = source.width, h = source.height;
  while (w > 1 || h > 1) {
    w = Math.max(1, Math.floor(w / 2)); h = Math.max(1, Math.floor(h / 2));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h), histogram = new Uint32Array(256);
    for (let i = 3; i < image.data.length; i += 4) histogram[image.data[i]]++;
    let sum = 0, cutoff = 1;
    for (let a = 255; a > 0; a--) { sum += histogram[a]; if (sum >= w * h * coverage) { cutoff = a; break; } }
    // Strong boosts only on the tiny plan-view levels; mid levels (hit by edge-on
    // cards at close range) stay soft so cards never become opaque squares.
    const cap = w >= 512 ? 1.6 : w >= 256 ? 2.1 : w >= 128 ? 2.6 : w >= 64 ? 3.2 : 8;
    const boost = Math.max(1, Math.min(cap, 60 / cutoff));
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = Math.min(255, image.data[i] * boost);
    ctx.putImageData(image, 0, 0);
    mips.push(canvas);
  }
  texture.mipmaps = mips; texture.generateMipmaps = false; texture.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Palms

const PALM_HEIGHT = 6.5; // metres to the frond base at scale 1

function buildPalmTemplate(anisotropy) {
  const frondTexture = makeFrondTexture();
  frondTexture.anisotropy = anisotropy;
  preserveFoliageCoverage(frondTexture);
  const barkTexture = makeBarkTexture();
  barkTexture.anisotropy = anisotropy;
  // --- Trunk: a slightly leaning, ringed shaft with a flared foot -----------
  const lean = .55;
  const axis = t => new THREE.Vector3(lean * t * t, t * PALM_HEIGHT, lean * .3 * t * t * t);
  const SEG = 30, RAD = 12;
  const tPos = [], tNrm = [], tUv = [], tIdx = [];
  const tangent = new THREE.Vector3(), n0 = new THREE.Vector3(), b0 = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, c = axis(t);
    tangent.copy(axis(Math.min(1, t + .002))).sub(axis(Math.max(0, t - .002))).normalize();
    const r = .25 - .08 * t + (t < .12 ? .08 * (1 - t / .12) ** 2 : 0) + (t > .9 ? .04 * ((t - .9) / .1) : 0);
    n0.set(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
    b0.crossVectors(tangent, n0);
    for (let j = 0; j <= RAD; j++) {
      const a = j / RAD * Math.PI * 2;
      d.copy(n0).multiplyScalar(Math.cos(a)).addScaledVector(b0, Math.sin(a));
      tPos.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r);
      tNrm.push(d.x, d.y, d.z);
      tUv.push(j / RAD, t * PALM_HEIGHT / .7);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    tIdx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const trunk = new THREE.BufferGeometry();
  trunk.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  trunk.setAttribute('normal', new THREE.Float32BufferAttribute(tNrm, 3));
  trunk.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  trunk.setIndex(tIdx);
  trunk.computeBoundingSphere();
  const trunkMaterial = new THREE.MeshStandardMaterial({ name: 'Palm trunk · ringed bark', map: barkTexture, bumpMap: barkTexture, bumpScale: .025, roughness: .9, metalness: 0, color: 0xffffff });
  // --- Crown: pinnate frond cards in a V cross-section, dead fronds, nuts ---
  const fPos = [], fNrm = [], fUv = [], fCol = [], fWind = [], fIdx = [];
  const top = axis(1);
  const FRONDS = 21, SEGF = 12;
  const addFrond = (yaw, elevation, length, droop, halfWidth, tile, colour, windScale, start, phase) => {
    const dirH = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const lateral = new THREE.Vector3(-dirH.z, 0, dirH.x);
    const point = t => start.clone().addScaledVector(dirH, length * t * Math.cos(elevation)).add(new THREE.Vector3(0, length * t * Math.sin(elevation) - droop * t * t, 0));
    const mid = point(.5);
    const roll = (hash(phase * 3) - .5) * .5;
    for (const side of [-1, 1]) {
      const base = fPos.length / 3;
      for (let i = 0; i <= SEGF; i++) {
        const t = i / SEGF, P = point(t);
        const T = point(Math.min(1, t + .01)).sub(point(Math.max(0, t - .01))).normalize();
        const down = new THREE.Vector3().crossVectors(T, lateral).normalize();
        if (down.y > 0) down.negate();
        const vee = .62 + roll * side + t * .25; // leaflets hang ~35-50 degrees
        const edge = new THREE.Vector3().addScaledVector(lateral, side * Math.cos(vee)).addScaledVector(down, Math.sin(vee)).multiplyScalar(halfWidth * (1 + .25 * Math.sin(t * Math.PI)));
        const E = P.clone().add(edge);
        const n = new THREE.Vector3().crossVectors(edge, T).normalize();
        if (n.y < 0) n.negate();
        for (const [Q, uu] of [[P, .5], [E, side > 0 ? 1 : 0]]) {
          fPos.push(Q.x, Q.y, Q.z);
          fNrm.push(n.x, n.y, n.z);
          fUv.push((tile + uu) / 4, t);
          fCol.push(colour.r, colour.g, colour.b);
          fWind.push(mid.x, mid.y, mid.z, Math.pow(t, 1.6) * windScale);
        }
      }
      for (let i = 0; i < SEGF; i++) {
        const a = base + i * 2;
        fIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };
  const colour = new THREE.Color();
  for (let f = 0; f < FRONDS; f++) {
    const order = ((f * 7) % FRONDS) / FRONDS; // 0 = youngest/upright, 1 = oldest/drooping
    const yaw = f / FRONDS * Math.PI * 2 + (hash(f * 5 + 1) - .5) * .35;
    const elevation = THREE.MathUtils.lerp(1.15, .08, order) + (hash(f * 9) - .5) * .18;
    const length = 4 + hash(f * 11 + 3) * .9;
    const droop = 1.1 + order * 2.3 + hash(f * 13) * .4;
    colour.setRGB(.86 + hash(f * 17) * .14, .9 + hash(f * 19) * .1, .8 + hash(f * 23) * .2).lerp(new THREE.Color(.95, .85, .5), order * order * .3);
    addFrond(yaw, elevation, length, droop, .7, f % 3, colour, 1, top.clone().add(new THREE.Vector3(0, .12 - order * .25, 0)), f);
  }
  // A few hanging dead fronds under the crown.
  for (let f = 0; f < 4; f++) {
    const yaw = f / 4 * Math.PI * 2 + .6 + hash(f * 31) * .5;
    colour.setRGB(.58 + hash(f * 7) * .12, .45 + hash(f * 3) * .1, .26);
    addFrond(yaw, -1.2 + hash(f * 29) * .15, 2.6 + hash(f * 37) * .4, .25, .5, 2, colour, .3, top.clone().add(new THREE.Vector3(0, -.35, 0)), 100 + f);
  }
  // Coconut cluster, textured from a reserved patch in the frond sheet.
  const nut = new THREE.SphereGeometry(1, 9, 7);
  for (let k = 0; k < 8; k++) {
    const a = hash(k * 41) * Math.PI * 2, rr = .22 + hash(k * 43) * .18, size = .13 + hash(k * 47) * .05;
    const cx = top.x + Math.cos(a) * rr, cy = top.y - .2 - hash(k * 53) * .35, cz = top.z + Math.sin(a) * rr;
    const base = fPos.length / 3, pos = nut.attributes.position, nrm = nut.attributes.normal, uv = nut.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      fPos.push(cx + pos.getX(i) * size, cy + pos.getY(i) * size * 1.15, cz + pos.getZ(i) * size);
      fNrm.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      fUv.push((1536 + 10 + uv.getX(i) * 60) / 2048, 1 - (10 + (1 - uv.getY(i)) * 60) / 1024);
      fCol.push(1, 1, 1);
      fWind.push(top.x, top.y, top.z, .05);
    }
    const idx = nut.index;
    for (let i = 0; i < idx.count; i++) fIdx.push(base + idx.getX(i));
  }
  nut.dispose();
  const fronds = new THREE.BufferGeometry();
  fronds.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  fronds.setAttribute('normal', new THREE.Float32BufferAttribute(fNrm, 3));
  fronds.setAttribute('uv', new THREE.Float32BufferAttribute(fUv, 2));
  fronds.setAttribute('color', new THREE.Float32BufferAttribute(fCol, 3));
  fronds.setAttribute('aWind', new THREE.Float32BufferAttribute(fWind, 4));
  fronds.setIndex(fIdx);
  fronds.computeBoundingSphere();
  const frondMaterial = new THREE.MeshStandardMaterial({
    name: 'Palm fronds · pinnate leaf cards', map: frondTexture, alphaTest: .3, side: THREE.DoubleSide,
    vertexColors: true, roughness: .68, metalness: 0, color: 0xffffff, envMapIntensity: .9,
  });
  frondMaterial.emissive.setRGB(.06, .1, .025);
  frondMaterial.emissiveMap = frondTexture;
  frondMaterial.emissiveIntensity = .25;
  applyWind(frondMaterial, .26);
  return { trunk, trunkMaterial, fronds, frondMaterial };
}

function addPalms(model, group, assets) {
  const placements = model.palmPlacements || [];
  if (!placements.length) return { count: 0, triangles: 0, meshes: 0 };
  const { trunk, trunkMaterial, fronds, frondMaterial } = assets.palm;
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const meshes = [[trunk, trunkMaterial, 'Palm trunks · instanced'], [fronds, frondMaterial, 'Palm crowns · instanced frond cards']].map(([geometry, material, name]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    placements.forEach((p, i) => {
      const s = p.scale || 1;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotation || 0, 0);
      dummy.scale.set(s, s * (.96 + hash(i * 61) * .1), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tint.setRGB(.94 + hash(i * 67) * .08, .95 + hash(i * 71) * .05, .9 + hash(i * 73) * .1);
      mesh.setColorAt(i, tint);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  });
  const triangles = (trunk.index.count + fronds.index.count) / 3 * placements.length;
  return { count: placements.length, triangles, meshes: meshes.length };
}

/** 2048x1024 sheet: three pinnate frond variants (rachis up the middle of
 * each 512 px column, 29 leaflet pairs); the fourth column only holds a
 * coconut colour patch so frond cards never sample it. */
function makeFrondTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 9177;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const palettes = [['#3f6f26', '#5f9238', '#2b4f19'], ['#467b2b', '#6a9c3e', '#315a1e'], ['#3a6a2a', '#588c37', '#284d1a']];
  const tapered = (x0, y0, cx, cy, x1, y1, width, fill, highlight) => {
    const steps = 14, left = [], right = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
      const len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const w = width * Math.pow(1 - t, .7) * (t < .08 ? t / .08 : 1) + .6;
      left.push([x + nx * w, y + ny * w]); right.push([x - nx * w, y - ny * w]);
    }
    ctx.beginPath();
    left.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    right.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = highlight; ctx.lineWidth = 1.2; ctx.stroke();
  };
  for (let tile = 0; tile < 3; tile++) {
    const cx = tile * 512 + 256, [base, light, dark] = palettes[tile];
    // Rachis / petiole.
    const rachis = ctx.createLinearGradient(0, 1024, 0, 0);
    rachis.addColorStop(0, '#8d7b4c'); rachis.addColorStop(.3, '#889a4a'); rachis.addColorStop(1, '#6f8f3c');
    ctx.beginPath(); ctx.moveTo(cx - 9, 1020); ctx.lineTo(cx + 9, 1020); ctx.lineTo(cx + 2.2, 28); ctx.lineTo(cx - 2.2, 28); ctx.closePath();
    ctx.fillStyle = rachis; ctx.fill();
    const pairs = 29;
    for (let k = 0; k < pairs; k++) {
      const t = (k + .5) / pairs, y = 905 - t * 860;
      const length = 80 + 170 * Math.pow(Math.sin(Math.PI * Math.min(.97, t * .86 + .08)), .7);
      const angle = (66 - t * 26) * Math.PI / 180;
      for (const side of [-1, 1]) {
        const a = angle + (random() - .5) * .14, droop = length * (.3 + random() * .12);
        const x0 = cx + side * 4, dxu = side * Math.sin(a), dyu = -Math.cos(a);
        const ctrlX = x0 + dxu * length * .55, ctrlY = y + dyu * length * .55 + droop * .1;
        const endX = x0 + dxu * length * .98, endY = y + dyu * length * .72 + droop;
        const shade = random() < .5 ? base : light;
        tapered(x0, y, ctrlX, ctrlY, endX, endY, 11 + random() * 4, shade, random() < .5 ? dark : light);
      }
    }
    // A few brown-tipped older leaflets near the base.
    for (let k = 0; k < 3; k++) {
      const side = k % 2 ? 1 : -1, y = 915 - k * 20;
      tapered(cx + side * 4, y, cx + side * 60, y - 30, cx + side * 110, y + 10, 5, '#8a7a3e', '#6b5b2e');
    }
  }
  // Coconut shading patch in the spare fourth column.
  const nut = ctx.createLinearGradient(0, 10, 0, 70);
  nut.addColorStop(0, '#8ea24b'); nut.addColorStop(.5, '#6e7f35'); nut.addColorStop(1, '#4a3a1b');
  ctx.fillStyle = nut; ctx.fillRect(1536 + 8, 8, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** 256x512 tileable grey-brown bark with horizontal leaf-scar rings. */
function makeBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  let seed = 5531;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  ctx.fillStyle = '#857b6d'; ctx.fillRect(0, 0, 256, 512);
  // Vertical fibre streaks (tile horizontally by construction).
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(${random() < .5 ? '58,50,42' : '170,160,145'},${(.05 + random() * .18).toFixed(3)})`;
    ctx.fillRect(random() * 256, random() * 512, 1 + random() * 2, 20 + random() * 120);
  }
  // Lichen and dark blotches, wrapped across the seam.
  for (let i = 0; i < 70; i++) {
    const x = random() * 256, y = random() * 512, rx = 6 + random() * 18, ry = 3 + random() * 7;
    ctx.fillStyle = random() < .55 ? `rgba(160,170,150,${(.12 + random() * .2).toFixed(3)})` : `rgba(70,60,50,${(.15 + random() * .2).toFixed(3)})`;
    for (const ox of [-256, 0, 256]) { ctx.beginPath(); ctx.ellipse(x + ox, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // Five leaf-scar rings per tile (0.7 m of trunk): a raised pale ridge over
  // a dark undercut, slightly wavy.
  for (let r = 0; r < 5; r++) {
    const y = r * 102.4 + 30;
    for (let x = 0; x < 256; x++) {
      const wave = Math.sin(x / 256 * Math.PI * 2 * 2 + r) * 2.5;
      ctx.fillStyle = 'rgba(190,180,165,.75)'; ctx.fillRect(x, y + wave - 5, 1, 7);
      ctx.fillStyle = 'rgba(60,52,44,.8)'; ctx.fillRect(x, y + wave + 2, 1, 4);
      ctx.fillStyle = 'rgba(120,110,98,.5)'; ctx.fillRect(x, y + wave + 6, 1, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// ---------------------------------------------------------------------------
// Hedges and planted beds

function addHedgeLeafDetail(model, group, atlas, hedgeMap) {
  const positions = [], normals = [], uvs = [], colors = [], winds = [], indices = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const tint = new THREE.Color();
  let sprays = 0;
  model.landscape.traverse(mesh => {
    if (!mesh.isMesh || !/^Foliage (olive|deep|light|sage)$/.test(mesh.material.name)) return;
    // The primitive cores become the dark shaded interior seen between leaves.
    mesh.material.roughness = 1; mesh.material.envMapIntensity = .5; mesh.material.map = hedgeMap; mesh.material.bumpMap = hedgeMap; mesh.material.bumpScale = .035; mesh.material.color.setHex(0x7f9661); mesh.material.needsUpdate = true;
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      // Ground and raised hedge beds only; do not replace palm fronds or move
      // the existing planters. Fine surface foliage hides their primitive core.
      if (a.distanceTo(b) > 1.2 || b.distanceTo(c) > 1.2) continue;
      n.crossVectors(b.clone().sub(a), c.clone().sub(a));
      const area = n.length() / 2;
      if (area < 1e-6) continue;
      n.normalize();
      if (n.y < -.3) continue;
      // Per-hedge tint from a coarse spatial hash, so each planter differs.
      const cell = Math.floor((a.x + 300) / 3.5) * 7919 + Math.floor((a.z + 300) / 3.5) * 104729 + Math.floor(a.y / 2) * 31;
      const hedgeTone = hash(cell);
      tint.setHSL(.21 + hedgeTone * .09, .32 + hash(cell + 1) * .25, .5 + hash(cell + 2) * .22);
      // Area-proportional sampling: roughly one spray per 0.065 square metres.
      const expected = area / .065;
      let count = Math.floor(expected);
      if (hash(i * 7 + sprays) < expected - count) count++;
      for (let k = 0; k < count; k++) {
        const r1 = hash(i * 3 + k * 17 + 1), r2 = hash(i * 5 + k * 19 + 2);
        const s = Math.sqrt(r1), w1 = 1 - s, w2 = s * (1 - r2), w3 = s * r2;
        p.set(a.x * w1 + b.x * w2 + c.x * w3, a.y * w1 + b.y * w2 + c.y * w3, a.z * w1 + b.z * w2 + c.z * w3);
        const size = .5 + hash(i + k * 23 + sprays) * .3;
        p.addScaledVector(n, .07 + hash(i * 11 + k) * .14);
        // Card tangent to the surface, randomly spun about the normal and tipped
        // slightly outward so the silhouette becomes ragged rather than smooth.
        u.set(1, 0, 0); if (Math.abs(n.x) > .85) u.set(0, 0, 1);
        v.crossVectors(n, u).normalize();
        u.crossVectors(v, n).normalize();
        q.setFromAxisAngle(n, hash(i * 13 + k * 29) * Math.PI * 2);
        u.applyQuaternion(q); v.applyQuaternion(q);
        const tiltAxis = u.clone();
        q.setFromAxisAngle(tiltAxis, (hash(i * 17 + k * 31) - .5) * 1.1);
        v.applyQuaternion(q);
        const normal = new THREE.Vector3().crossVectors(u, v).normalize();
        if (normal.dot(n) < 0) normal.negate();
        u.multiplyScalar(size * .44); v.multiplyScalar(size * .5);
        const base = positions.length / 3, tile = sprays % 16, x0 = tile % 4 / 4, x1 = x0 + .25, y1 = 1 - Math.floor(tile / 4) / 4, y0 = y1 - .25;
        for (const [x, y, tx, ty] of [[-1, -1, x0, y0], [1, -1, x1, y0], [1, 1, x1, y1], [-1, 1, x0, y1]]) {
          positions.push(p.x + x * u.x + y * v.x, p.y + x * u.y + y * v.y, p.z + x * u.z + y * v.z);
          normals.push(normal.x, normal.y, normal.z); uvs.push(tx, ty);
          colors.push(tint.r, tint.g, tint.b);
          winds.push(p.x, p.y, p.z, .5 + hash(i + k) * .5);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3); sprays++;
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aWind', new THREE.Float32BufferAttribute(winds, 4));
  geo.setIndex(indices); geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ name: 'Dense photographed hedge foliage', map: atlas, color: 0xffffff, vertexColors: true, roughness: .96, side: THREE.DoubleSide, alphaTest: .2, envMapIntensity: .7 });
  mat.emissive.setRGB(.1, .16, .05); mat.emissiveMap = atlas; mat.emissiveIntensity = .18;
  applyWind(mat, .03);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'Fine leaf surfaces · hedge and planted beds'; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  return { sprays, mesh };
}

// ---------------------------------------------------------------------------
// Impostor baking

function bakeImpostorTexture(renderer, assets) {
  const template = assets.templates[0][0];
  const scene = new THREE.Scene();
  const bake = new THREE.Group();
  for (const part of template.parts) {
    const material = part.material.clone();
    bake.add(new THREE.Mesh(part.geometry, material));
  }
  const crown = makeCrown(assets.crowns[0].points.slice(0, 1650), 0, 0, template);
  const leafMaterial = new THREE.MeshStandardMaterial({ map: assets.atlas, color: 0xf0fff1, roughness: .85, side: THREE.DoubleSide, alphaTest: .25, vertexColors: true });
  leafMaterial.emissive.setRGB(.14, .23, .065); leafMaterial.emissiveMap = assets.atlas; leafMaterial.emissiveIntensity = .22;
  bake.add(new THREE.Mesh(crown, leafMaterial));
  bake.scale.set(1.1, 1, 1.1); // matches the average ground-tree spread
  scene.add(bake);
  // Soft sky/ground ambient only, so the sheet is close to albedo with a
  // gentle top-to-bottom gradient; the scene sun lights the cards afterwards.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8c8c, Math.PI));
  bake.updateMatrixWorld(true);
  const bound = new THREE.Box3().setFromObject(bake);
  const size = bound.getSize(new THREE.Vector3());
  const frame = Math.max(size.x, size.z, size.y) * 1.03;
  const aspect = frame / size.y; // atlas cell width in tree heights
  const topHeight = (CROWN_SPECS[0].centre + CROWN_SPECS[0].radiusV * .15) / size.y;
  const width = 1024, height = 512;
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true, stencilBuffer: false });
  const previousTarget = renderer.getRenderTarget();
  const previousColor = renderer.getClearColor(new THREE.Color()), previousAlpha = renderer.getClearAlpha();
  const previousShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x5e7a3c, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  const previousAutoClear = renderer.autoClear;
  renderer.autoClear = false;
  // Three applies a render target's viewport/scissor when it is bound, so
  // rebind before each half.
  const side = new THREE.OrthographicCamera(-frame / 2, frame / 2, frame, 0, -frame, frame);
  side.position.set(0, 0, 0); side.lookAt(0, 0, -1);
  target.scissorTest = true;
  target.viewport.set(0, 0, 512, 512); target.scissor.set(0, 0, 512, 512);
  renderer.setRenderTarget(target);
  renderer.render(scene, side);
  const top = new THREE.OrthographicCamera(-frame / 2, frame / 2, frame / 2, -frame / 2, -frame, frame * 2);
  top.position.set(0, size.y + 1, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0);
  target.viewport.set(512, 0, 512, 512); target.scissor.set(512, 0, 512, 512);
  renderer.setRenderTarget(target);
  renderer.render(scene, top);
  renderer.autoClear = previousAutoClear;
  // Read back, convert to sRGB and build a coverage-preserving mip chain, so
  // distant impostors keep their leaf mass instead of fading to twigs.
  const pixels = new Uint8Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  renderer.setRenderTarget(previousTarget);
  renderer.setClearColor(previousColor, previousAlpha);
  renderer.shadowMap.enabled = previousShadow;
  target.dispose();
  crown.dispose(); leafMaterial.dispose();
  for (const child of bake.children) if (child.material !== leafMaterial) child.material.dispose();
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lut[i] = Math.round((c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055) * 255); }
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const src = (height - 1 - y) * width * 4, dst = y * width * 4;
    for (let x = 0; x < width * 4; x += 4) {
      image.data[dst + x] = lut[pixels[src + x]];
      image.data[dst + x + 1] = lut[pixels[src + x + 1]];
      image.data[dst + x + 2] = lut[pixels[src + x + 2]];
      image.data[dst + x + 3] = pixels[src + x + 3];
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  preserveFoliageCoverage(texture);
  texture.userData = { aspect, topHeight };
  return texture;
}
