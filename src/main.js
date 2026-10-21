import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Water } from './lake-water.js';
import { createModel } from './model.js';
import * as Vegetation from './vegetation.js';
import { createTraffic } from './traffic.js';
import { improveGrounds } from './ground-detail.js';
import { addRealisticPeople } from './people.js';
import { createInteriors } from './interiors.js';
import { createAtmosphere, MODE_TIMES } from './atmosphere.js';
import { createPost } from './post.js';
import { createQualityMonitor, TIERS } from './quality.js';
import { createFlight, createTour, ease, makePath } from './camera-paths.js';
import { createContext } from './context.js';
import { upgradeMaterials } from './materials.js';
import { createScenes, SCENES } from './scenes.js';
import { UNITS, resolveUnit } from './units.js';
import { createEmbedApi } from './embed-api.js';
import { createVR, VR_ENABLED } from './vr.js';
import { createProgress, PHASES } from './progress.js';
import './style.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-600.css';
import '@fontsource/manrope/latin-700.css';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 680px)').matches;
const privateScans = import.meta.env.VITE_PREVIEW_ONLY !== '1' && params.get('private') === '1';
const embedMode = params.get('embed') === '1';

// ---------------------------------------------------------------------------
// Capability check: three r180 needs WebGL 2. Show a clear message otherwise.
function webgl2Available() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2', { failIfMajorPerformanceCaveat: false })); } catch { return false; }
}
if (!webgl2Available()) {
  $('#loading').hidden = true;
  $('#no-webgl').hidden = false; const img = $('#no-webgl img'); if (img) { img.onerror = () => img.remove(); img.src = img.dataset.src; }
  throw new Error('WebGL 2 unavailable');
}

// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.3, 6000);
camera.layers.enable(1); // layer 1 = detail the lake reflection skips (people)
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('#viewport').appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;
renderer.domElement.setAttribute('aria-label', '3D building. Arrow keys pan; use the zoom and orbit buttons for additional keyboard controls.');

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.065; controls.minDistance = 7; controls.maxDistance = 530;
controls.maxPolarAngle = Math.PI * 0.489; controls.minPolarAngle = 0.02; controls.target.set(0, 29, 0);
controls.autoRotateSpeed = 0.38; controls.zoomSpeed = 0.75; controls.panSpeed = 0.7; controls.listenToKeyEvents(renderer.domElement);

const flight = createFlight(camera, controls);
const atmosphere = createAtmosphere(scene, renderer, { reduced });
const post = createPost(renderer, scene, camera);

// Layer 1 = heavy detail that the lake reflection can skip (people, far trees).
const REFLECT_MASK = 1; // layer 0 only

const model = createModel(); scene.add(model.root);
const interiors = createInteriors(); scene.add(interiors.root);
const traffic = createTraffic(model);
const context = createContext(); scene.add(context.group);

// Lake: planar reflections, animated normals, colour follows the atmosphere.
const normals = makeWaterNormals();
const lake = new Water(new THREE.PlaneGeometry(6000, 6000), { textureWidth: 1024, textureHeight: 1024, waterNormals: normals, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xfff1d9, waterColor: 0x1f5d6d, distortionScale: 1.1, fog: true, reflectionLayers: REFLECT_MASK, frameSkip: 0 });
lake.rotation.x = -Math.PI / 2; lake.position.y = -0.27; lake.material.uniforms.size.value = 1.1;
lake.material.fragmentShader = lake.material.fragmentShader.replace('float rf0 = 0.3;', 'float rf0 = 0.12;');
lake.name = 'Reflective lake'; lake.userData.excludeFromExport = true; scene.add(lake);

// Pools: physical water over caustic tiles.
const poolWater = new THREE.MeshPhysicalMaterial({ name: 'Pool water', color: 0x2ea7b6, metalness: 0, roughness: 0.06, normalMap: normals, normalScale: new THREE.Vector2(0.14, 0.14), clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, transparent: true, opacity: 0.72, ior: 1.33, reflectivity: 0.6 });
for (const p of model.pools) {
  let geometry;
  if (p.outline) { const shape = new THREE.Shape(p.outline.map(([x, z]) => new THREE.Vector2(x, -z))); geometry = new THREE.ShapeGeometry(shape, 8); geometry.rotateX(-Math.PI / 2); geometry.translate(0, p.y, 0); }
  else { geometry = new THREE.PlaneGeometry(p.w, p.d); geometry.rotateX(-Math.PI / 2); geometry.translate(p.x, p.y, p.z); }
  const mesh = new THREE.Mesh(geometry, poolWater); mesh.name = 'Pool water surface'; mesh.renderOrder = 2; model.building.add(mesh);
}

// ---------------------------------------------------------------------------
// Loading
const status = text => { const el = $('#loading p'); if (el) el.textContent = text; };
const loadingTasks = [];
let groundStats, peopleSystem, vegetation, materialsPass, impostors;
loadingTasks.push(improveGrounds(model, renderer).then(stats => { groundStats = stats; window.__groundStats = stats; context.applyTextures?.({ grass: model.materials.Meadow, asphalt: model.materials['Road asphalt'] }); }));
loadingTasks.push(upgradeMaterials(model, renderer).then(m => { materialsPass = m; }).catch(e => console.warn('Material pass failed', e)));
loadingTasks.push(addRealisticPeople(model, renderer, { privateScans }).then(stats => { window.__peopleStats = stats; peopleSystem = stats.system || null; if (stats.group) { stats.group.traverse(o => o.layers.set(1)); } }).catch(e => console.warn('People failed', e)));
loadingTasks.push(Vegetation.addRealisticVegetation(model, renderer).then(stats => { vegetation = stats; window.__treeStats = stats; })
  .then(async () => {
    if (Vegetation.createTreeImpostors) {
      try { impostors = await Vegetation.createTreeImpostors(renderer, context.treeLinePlacements); if (impostors?.mesh) { impostors.mesh.name = 'Context woodland impostors'; impostors.mesh.userData.excludeFromExport = true; scene.add(impostors.mesh); } } catch (e) { console.warn('Impostors failed', e); }
    }
  })
  .catch(error => { console.error('Detailed tree loading failed', error); toast('Detailed tree assets could not load. Please reload the viewer.'); }));
loadingTasks.push(atmosphere.ensureSkiesFor(MODE_TIMES.golden));
loadingTasks.push(new THREE.TextureLoader().loadAsync('/textures/limestone-4k.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.3, 0.3); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); const m = model.materials['Honed limestone']; if (m && !m.map) { m.map = t; m.needsUpdate = true; } }).catch(() => {}));

// ---------------------------------------------------------------------------
// Views
const views = {
  hero: { position: [155, 118, 245], target: [0, 30, 2], kicker: 'THE WATERFRONT', title: 'A new perspective.', description: 'Twin towers. One lakeside destination.' },
  front: { position: [2, 58, 280], target: [0, 33, 15], kicker: 'LAKEFRONT ELEVATION', title: 'Designed around the view.', description: 'Layered balconies, a shared podium, an open horizon.' },
  pool: { position: [42, 75, 89], target: [0, 28, 3], kicker: 'THE CENTRAL POOLS', title: 'Between the towers.', description: 'Two pool gardens, joined by an open middle walkway.' },
  bridge: { position: [82, 106, 94], target: [0, 72, -7], kicker: 'THE SKY GARDEN', title: 'A connection above it all.', description: 'A planted bridge brings the two towers together.' },
  plan: { position: [0, 880, 1], target: [0, 1, -9], kicker: 'SITE & LANDSCAPE', title: 'The bigger picture.', description: 'Numbered to match your original site plan.' },
  rear: { position: [-153, 100, -225], target: [0, 25, -20], kicker: 'THE ARRIVAL', title: 'A considered welcome.', description: 'The 60 ft road, central entrance and curved drives.' },
  plaza: { position: [60, 34, 130], target: [0, 3, 69], kicker: 'LAKE VIEW PLAZA · 5', title: 'A place by the lake.', description: 'Crescent gardens, shaded seating and curving paths.' },
  shops: { position: [76, 56, 120], target: [0, 24, 38], kicker: 'SHOPPING COMPLEX · 3', title: 'The waterfront terrace.', description: 'Open-air dining, garden lounges and active shopfronts.' },
  // Cinematic-only framings (reachable through the API and the render script).
  aerial: { position: [40, 400, 215], target: [0, 0, -14], kicker: 'AERIAL', title: 'The whole site.', description: 'Two central pools, crescent plaza, 60 ft road, drive and lake channels.', fov: 40 },
  arrival: { position: [-5, 5.2, -119], target: [0, 10, -52], kicker: 'ARRIVAL DRIVE', title: 'Arrive.', description: 'Through the gate, along the planted drive.', fov: 50 },
  retail: { position: [34, 7, 92], target: [-4, 9, 50], kicker: 'RETAIL FRONT', title: 'The shopping complex.', description: 'White-framed shopfronts and planted terraces.', fov: 44 },
  poolDeck: { position: [-30, 27.4, 40], target: [0, 25.4, -4], kicker: 'POOL DECK', title: 'The pool deck.', description: 'Loungers, cabanas and two pools.', fov: 50 },
  skyGarden: { position: [26, 79.5, 24], target: [0, 76.2, -7], kicker: 'SKY GARDEN', title: 'The sky garden.', description: 'A planted bridge between the towers.', fov: 46 },
  rooftop: { position: [-66, 94, 44], target: [-35, 82, -2], kicker: 'ROOFTOP', title: 'Planted tower roofs.', description: 'Curved planted beds at the tower ends.', fov: 44 },
  nightFinale: { position: [-20, 25.6, 46], target: [0, 44, -12], kicker: 'NIGHT', title: 'Night.', description: 'Pool reflections and lit interiors.', fov: 54 },
  plazaDay: { position: [52, 24, 122], target: [0, 12, 50], kicker: 'A DAY AT LAKESIDE', title: 'Morning to night.', description: 'The plaza across the day.', fov: 40 },
  pano: { position: [10, 34, 300], target: [0, 34, 0], kicker: 'PANORAMA', title: 'Lakefront.', description: 'Ultra-wide lakefront strip.', fov: 30 },
  mist: { position: [26, 26, 330], target: [0, 38, 10], kicker: 'MIST', title: 'From the mist.', description: 'Towers emerging from lake mist.', fov: 38 },
  towerDetail: { position: [-6, 36, 54], target: [-24, 52, -4], kicker: 'TOWER', title: 'Sculpted towers.', description: 'Curved balcony bands and the inner balcony spine.', fov: 42 },
  build: { position: [150, 112, 236], target: [0, 22, -6], kicker: 'CONSTRUCTION PROGRESS', title: 'The build, phase by phase.', description: 'Scrub the timeline or play the build. Illustrative sequence, not a programme.', fov: 40 },
};
const poolTour = [
  { position: [-30, 27.4, 40], target: [0, 25.4, -4], duration: 7, label: 'The pool deck between the towers' },
  { position: [-12, 26.2, 31], target: [10, 25, 8], duration: 8, label: 'Cabanas and loungers beside the main pool' },
  { position: [19, 26.6, 2], target: [-6, 25.2, -14], duration: 8, label: 'The middle walkway to the water garden' },
  { position: [2, 27.5, -34], target: [0, 25.2, -8], duration: 8, label: 'The water garden pool and its planted islands' },
  { position: [-27, 27.2, -28], target: [0, 27, 22], duration: 8, label: 'Back toward the lake' },
];
const poolHotspots = [
  { position: [0, 25.6, 18], label: 'Main pool', text: 'A 33 × 15 m lap pool on the podium roof.' },
  { position: [0, 25.6, -13], label: 'Water garden', text: 'An organic pool with planted islands.' },
  { position: [0, 25.6, 4], label: 'Middle walkway', text: 'The open walkway between the two pools.' },
  { position: [27, 27, 19], label: 'Cabanas', text: 'Shaded daybeds beside the main pool.' },
];

let currentView = 'hero', atmosphereMode = 'golden', capturing = false, clay = false, exporting = false, tour = null, activeHotspots = [], inInterior = null;
const savedMaterials = new Map();
const clayMaterial = new THREE.MeshStandardMaterial({ color: 0xe5e5df, roughness: 0.84 });

function setCaption(kicker, title, description) { $('#view-kicker').textContent = kicker; $('#view-title').textContent = title; $('#view-description').textContent = description; }
function setActiveTab(name) { document.querySelectorAll('[data-view]').forEach(b => { const active = b.dataset.view === name; b.classList.toggle('active', active); b.setAttribute('aria-pressed', active); }); }
function viewPose(view) {
  const position = new THREE.Vector3(...view.position), target = new THREE.Vector3(...view.target);
  if (!capturing && innerWidth / innerHeight < 1) position.sub(target).multiplyScalar(view.fov ? 1.3 : (currentView === 'pool' || currentView === 'bridge' ? 1.4 : 1.72)).add(target);
  return { position, target };
}
function stopTour() { if (tour) { tour.stop(); tour = null; } $('#tour-bar').hidden = true; activeHotspots = []; $('#hotspots').innerHTML = ''; }
function leaveInterior() {
  if (!inInterior) return;
  interiors.show(null); model.building.visible = true; context.group.visible = true; lake.visible = true; inInterior = null;
  atmosphere.fitShadows(atmosphere.siteBox);
}
function flyTo(name, immediate = false) {
  const view = views[name]; if (!view) return;
  stopTour();
  const wasInside = inInterior;
  currentView = name; $('#space').value = 'exterior';
  const { position, target } = viewPose(view);
  const fov = view.fov || (name === 'plan' ? 16 : 38);
  controls.minDistance = 7; controls.maxDistance = name === 'plan' ? 1400 : 530; controls.maxPolarAngle = Math.PI * 0.489;
  atmosphere.setFogScale(name === 'plan' ? 0.12 : name === 'aerial' ? 0.45 : 1);
  const finish = () => { camera.fov = fov; camera.updateProjectionMatrix(); };
  if (immediate || reduced) { flight.cancel(); leaveInterior(); camera.position.copy(position); controls.target.copy(target); finish(); }
  else if (wasInside) {
    // Exit through the glazing, fade over the moment the room study is swapped for the building.
    const v = interiors.views[wasInside];
    const out = new THREE.Vector3(...v.approach); out.z += 10;
    let swapped = false;
    flight.flyThrough([out, position], [new THREE.Vector3(...v.target), target], { duration: 4200, easing: ease.inOut, fovFrom: camera.fov, fovTo: fov, onProgress: t => { if (t > 0.3 && !swapped) { swapped = true; flash(); leaveInterior(); } } });
  } else flight.flyTo(position, target, { duration: name === 'plan' || currentView === 'plan' ? 2600 : 2000, lift: name === 'plan' ? 0.05 : 0.16, fov });
  controls.autoRotate = false; $('#autorotate').checked = false;
  setActiveTab(name);
  setCaption(view.kicker, view.title, view.description);
  $('#labels').checked = name === 'plan';
  noteUnit('overview');
}
function flash() { const el = $('#fade'); el.classList.remove('run'); void el.offsetWidth; el.classList.add('run'); }

// Interiors: continuous eased fly-in to the floor, swap behind a short fade, then a guided tour.
function showInterior(name, immediate = false) {
  if (name === 'pools') return showPoolDeck(immediate);
  const view = interiors.views[name]; if (!view) return;
  if (progress?.active) setModelMode('built', { immediate: true });
  stopTour(); atmosphere.setFogScale(0.3);
  noteUnit(UNIT_BY_INTERIOR[name] || 'overview');
  currentView = name; $('#space').value = name;
  controls.minDistance = 0.5; controls.maxDistance = 1600; controls.maxPolarAngle = Math.PI * 0.7; controls.autoRotate = false; $('#autorotate').checked = false; $('#labels').checked = false;
  setActiveTab(null);
  setCaption(view.floor.toUpperCase(), view.title, 'Approaching the selected floor…');
  const enter = () => {
    interiors.show(name); model.building.visible = false; context.group.visible = false; inInterior = name;
    const room = interiors.rooms[name]; const box = new THREE.Box3().setFromObject(room); box.expandByScalar(4); atmosphere.fitShadows(box);
    spawnRoomPeople(name);
  };
  const finish = () => {
    controls.maxDistance = 40; camera.fov = 62; camera.updateProjectionMatrix();
    setCaption(view.floor.toUpperCase(), view.title, 'Orbit freely · near walls cut away automatically · choose Exterior to return.');
    startTour(view.tour, view.hotspots);
  };
  const final = new THREE.Vector3(...view.position), target = new THREE.Vector3(...view.target);
  if (immediate || reduced) { flight.cancel(); enter(); camera.position.copy(final); controls.target.copy(target); finish(); return; }
  const approach = new THREE.Vector3(...view.approach), entry = new THREE.Vector3(...view.entry);
  let swapped = false;
  flight.flyThrough([approach, entry, final], [target, target, target], { duration: 5200, easing: ease.inOut, fovFrom: camera.fov, fovTo: 62, onProgress: t => { if (t > 0.58 && !swapped) { swapped = true; flash(); enter(); } }, onComplete: finish });
}
function showPoolDeck(immediate = false) {
  if (progress?.active) setModelMode('built', { immediate: true });
  stopTour(); leaveInterior(); noteUnit('pool');
  currentView = 'pools'; $('#space').value = 'pools'; setActiveTab(null);
  controls.minDistance = 2; controls.maxDistance = 200; controls.maxPolarAngle = Math.PI * 0.489;
  const w = poolTour[0];
  setCaption('PODIUM ROOF', 'The central pools.', 'Guided tour · pause with the button or by dragging.');
  const done = () => startTour(poolTour, poolHotspots);
  if (immediate || reduced) { flight.cancel(); camera.position.set(...w.position); controls.target.set(...w.target); camera.fov = 50; camera.updateProjectionMatrix(); done(); }
  else flight.flyTo(w.position, w.target, { duration: 3200, lift: 0.1, fov: 50, onComplete: done });
}
const spawnedRooms = new Set();
function spawnRoomPeople(name) {
  if (spawnedRooms.has(name) || !peopleSystem) return;
  const view = interiors.views[name]; const room = interiors.rooms[name];
  if (!view?.people || !room) return;
  spawnedRooms.add(name);
  for (const spec of view.people) { try { peopleSystem.spawn({ ...spec, parent: room }); } catch (e) { console.warn('spawn failed', e); } }
}
function startTour(waypoints, hotspots) {
  if (!waypoints?.length) return;
  tour = createTour(flight, camera, controls, waypoints, { onWaypoint: w => { $('#tour-caption').textContent = w.label || ''; } });
  $('#tour-bar').hidden = false;
  $('#tour-caption').textContent = waypoints[0].label || '';
  activeHotspots = (hotspots || []).map(h => { const el = document.createElement('button'); el.className = 'hotspot'; el.type = 'button'; el.innerHTML = `<b></b><span>${h.label}</span>`; el.title = h.text || ''; el.addEventListener('click', () => { toast(`${h.label}: ${h.text || ''}`); }); $('#hotspots').appendChild(el); return { el, position: new THREE.Vector3(...h.position) }; });
  if (!reduced) tour.play();
  updateTourButton();
}
function updateTourButton() { const b = $('#tour-toggle'); if (!b) return; const playing = tour?.playing; b.textContent = playing ? 'Pause tour' : 'Play tour'; b.setAttribute('aria-pressed', !!playing); }
$('#tour-toggle').addEventListener('click', () => { if (!tour) return; tour.toggle(); updateTourButton(); });
controls.addEventListener('start', () => { flight.cancel(); if (tour?.playing) { tour.pause(); updateTourButton(); } if (controls.autoRotate) { controls.autoRotate = false; $('#autorotate').checked = false; } });

// ---------------------------------------------------------------------------
// Unit routes (B2): ?unit= and postMessage setUnit. See src/units.js.
const UNIT_BY_INTERIOR = Object.fromEntries(Object.entries(UNITS).filter(([, u]) => u.kind === 'interior').map(([k, u]) => [u.target, k]));
let currentUnit = 'overview', modelMode = 'built', progress = null, vr = null;
function noteUnit(key) {
  if (key === currentUnit) return;
  currentUnit = key; document.body.dataset.unit = key;
  const chip = $('#unit-chip-label'); if (chip) chip.textContent = UNITS[key]?.label || key;
  api.post({ type: 'unitChanged', unit: key });
}
function setUnit(name, { immediate = false } = {}) {
  const key = resolveUnit(name), unit = UNITS[key];
  if (unit.kind === 'view') { if (progress?.active && currentView !== 'build') flyTo('build', immediate); else flyTo(unit.target, immediate); }
  else if (unit.kind === 'pools') showPoolDeck(immediate);
  else showInterior(unit.target, immediate);
  noteUnit(key);
  const chip = $('#unit-chip-label'); if (chip) chip.textContent = unit.label;
  return key;
}
// Construction-progress mode: 'built' shows the finished model, 'progress' the phased build.
function setModelMode(mode, { immediate = false, silent = false } = {}) {
  if (mode !== 'built' && mode !== 'progress') return;
  if (mode === modelMode) return;
  modelMode = mode;
  document.querySelectorAll('[data-model]').forEach(b => { const on = b.dataset.model === mode; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on); });
  document.body.classList.toggle('progress-mode', mode === 'progress');
  if (mode === 'progress') {
    if (clay) { $('#clay').checked = false; setClay(false); }
    flyTo('build', immediate);
    progress.enter();
    $('#progress-bar').hidden = false;
    updateProgressUI(progress.info());
  } else {
    progress.exit();
    $('#progress-bar').hidden = true;
    if (currentView === 'build') flyTo('hero', immediate);
  }
  if (!silent) api.post({ type: 'modeChanged', mode });
}
function setProgress(percent, { immediate = false } = {}) {
  const v = Number(percent); if (!isFinite(v)) return;
  if (modelMode !== 'progress') setModelMode('progress', { immediate });
  progress.set(THREE.MathUtils.clamp(v, 0, 100), { immediate });
}
function buildProgressUI() {
  const segs = $('#progress-segments'), labels = $('#progress-labels');
  for (const ph of PHASES) {
    const seg = document.createElement('span'); seg.style.flexBasis = `${ph.weight}%`; segs.appendChild(seg);
    const b = document.createElement('button'); b.type = 'button'; b.style.flexBasis = `${ph.weight}%`; b.textContent = ph.short; b.title = `${ph.label} · ${ph.weight}%`; b.addEventListener('click', () => setProgress(ph.start + ph.weight * 0.55)); labels.appendChild(b);
  }
  $('#progress-range').addEventListener('input', e => progress.set(parseFloat(e.target.value)));
  $('#progress-play').addEventListener('click', () => (progress.state.playing ? progress.pause() : progress.play()));
  progress.onChange(updateProgressUI);
}
function updateProgressUI(i) {
  if (!i) return;
  const pct = Math.round(i.percent);
  $('#progress-pct').textContent = `${pct}%`;
  $('#progress-phase').textContent = i.phase.label;
  $('#progress-step').textContent = `Phase ${i.index + 1} of ${PHASES.length}`;
  const r = $('#progress-range'); if (document.activeElement !== r) r.value = i.percent; r.setAttribute('aria-valuetext', `${pct}% · ${i.phase.label}`);
  $('#progress-fill').style.width = `${i.percent}%`;
  const segs = $('#progress-segments').children, labels = $('#progress-labels').children;
  for (let k = 0; k < segs.length; k++) { segs[k].classList.toggle('done', k < i.index); segs[k].classList.toggle('active', k === i.index); labels[k]?.classList.toggle('active', k === i.index); }
  const play = $('#progress-play'); play.querySelector('span').textContent = i.playing ? 'Pause' : (i.percent >= 99.9 ? 'Replay build' : 'Play build'); play.setAttribute('aria-pressed', !!i.playing);
  // Post only on change (percent to 0.1, phase or play state) so the parent is not flooded every frame.
  const key = `${Math.round(i.percent * 10)}|${i.index}|${i.playing ? 1 : 0}`;
  if (i.active && key !== updateProgressUI.last) { updateProgressUI.last = key; api.post({ type: 'progress', percent: Math.round(i.percent * 10) / 10, phase: i.phase.id, phaseIndex: i.index, playing: !!i.playing }); }
}
document.querySelectorAll('[data-model]').forEach(b => b.addEventListener('click', () => setModelMode(b.dataset.model)));
// postMessage API (inbound). Origin validation lives in embed-api.js.
const api = createEmbedApi({ params, onMessage: data => {
  switch (data.type) {
    case 'setUnit': if (typeof data.unit === 'string') setUnit(data.unit); break;
    case 'setLighting': case 'lighting': if (typeof data.mode === 'string' && MODE_TIMES[data.mode]) lightMode(data.mode); break;
    case 'setProgress': setProgress(data.percent ?? data.value); break;
    case 'setMode': if (data.mode === 'built' || data.mode === 'progress') setModelMode(data.mode); break;
    case 'playBuild': if (modelMode !== 'progress') setModelMode('progress'); data.value === false ? progress.pause() : progress.play(); break;
    case 'setMist': if (typeof data.value === 'number') atmosphere.setMist(THREE.MathUtils.clamp(data.value, 0, 1)); break;
    case 'getState': api.post({ type: 'state', ...publicState() }); break;
    case 'ping': api.post({ type: 'pong' }); break;
    default: scenes?.handleMessage?.(data);
  }
} });
function publicState() { return { unit: currentUnit, mode: modelMode, progress: progress ? Math.round(progress.percent * 10) / 10 : 0, lighting: atmosphereMode, view: currentView, vr: { supported: !!vr?.state.supported, enabled: VR_ENABLED } }; }

// ---------------------------------------------------------------------------
// Lighting modes
function syncAtmosphere(state) {
  lake.material.uniforms.sunDirection.value.copy(state.sunDirection);
  lake.material.uniforms.sunColor.value.copy(state.waterSun);
  lake.material.uniforms.waterColor.value.copy(state.water);
  poolWater.color.copy(new THREE.Color(0x2ea7b6).lerp(new THREE.Color(0x0e3a48), state.lamps * 0.8));
  const floorsOn = $('#floor-lights').checked;
  materialsPass?.setGlow(floorsOn ? state.glow : 0);
  if (!materialsPass) { if (model.materials['Warm interiors']) model.materials['Warm interiors'].emissiveIntensity = floorsOn ? state.glow : 0; if (model.materials['Architectural lighting']) model.materials['Architectural lighting'].emissiveIntensity = floorsOn ? Math.max(0.3, state.glow) : 0; }
  context.setNight(state.lamps);
  traffic.setEvening(state.lamps > 0.5);
  interiors.setEvening?.(state.lamps > 0.5);
  atmosphere.lamps.visible = floorsOn && state.lamps > 0.02 && state.quality.lamps;
  document.body.classList.toggle('evening', state.time > 0.8);
}
atmosphere.onChange(syncAtmosphere);
async function lightMode(mode, { silent = false } = {}) {
  atmosphereMode = mode;
  document.querySelectorAll('[data-light]').forEach(b => { const active = b.dataset.light === mode; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', active); });
  await atmosphere.setMode(mode);
  if (!silent) updateResolution();
}

// ---------------------------------------------------------------------------
// Quality
let lakeSimple = null;
function applyQuality(s, tier, reason) {
  renderer.setPixelRatio(s.pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight, s.pixelRatio);
  post.setAO(s.ao); post.setBloom(s.bloom); post.setEnabled(s.post);
  atmosphere.setShadowQuality(s.shadow); atmosphere.setLampsEnabled(s.lamps);
  lake.setResolution(s.lake); lake.setFrameSkip(tier >= 3 ? 1 : 0);
  vegetation?.setFarDetail?.(s.farDetail);
  if (impostors?.mesh) impostors.mesh.visible = tier < 4;
  renderer.shadowMap.type = tier >= 2 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.needsUpdate = true;
  scenes?.notifyQuality?.(tier);
  updateResolution();
  window.__qualityTier = tier;
}
const quality = createQualityMonitor({ apply: applyQuality, reduced, initial: params.get('quality') === 'ultra' ? 0 : 1, onFallback: () => scenes?.fallback?.('frame-time') });
function updateResolution() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const t = TIERS[quality.state.tier]?.name || '';
  $('#resolution').textContent = `${size.x.toLocaleString()} × ${size.y.toLocaleString()} · ${t.toUpperCase()}`;
}
$('#quality').addEventListener('change', e => { const v = e.target.value; if (v === 'auto') quality.setManual(null); else quality.setManual({ ultra: 0, high: 1, balanced: 2, low: 3 }[v] ?? 1); });

// ---------------------------------------------------------------------------
// UI
function toast(text) { const el = $('#toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 4800); }
const annotationEls = model.anchors.map(anchor => { const el = document.createElement('span'); el.className = 'annotation'; const badge = document.createElement('b'); badge.textContent = anchor.number; const caption = document.createElement('span'); caption.textContent = anchor.text; el.append(badge, caption); $('#annotations').appendChild(el); return { anchor, el }; });
const projected = new THREE.Vector3();
function place(el, world, margin = 0.93) {
  projected.copy(world).project(camera);
  const visible = projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < margin && Math.abs(projected.y) < 0.9;
  el.style.display = visible ? 'flex' : 'none';
  if (visible) el.style.transform = `translate(${(projected.x * 0.5 + 0.5) * innerWidth}px,${(-projected.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`;
}
function updateAnnotations() {
  const show = $('#labels').checked; document.body.classList.toggle('plan-view', currentView === 'plan');
  for (const { anchor, el } of annotationEls) { if (!show) { el.style.display = 'none'; continue; } place(el, new THREE.Vector3(...anchor.position)); }
  for (const h of activeHotspots) place(h.el, h.position, 0.96);
}
function setClay(enabled) { clay = enabled; model.building.traverse(obj => { if (!obj.isMesh) return; if (enabled) { savedMaterials.set(obj, obj.material); obj.material = clayMaterial; } else if (savedMaterials.has(obj)) { obj.material = savedMaterials.get(obj); savedMaterials.delete(obj); } }); }
function setSettings(open) { $('#settings-body').hidden = !open; $('#inspector').classList.toggle('collapsed', !open); $('#settings-toggle').setAttribute('aria-expanded', open); }
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => flyTo(b.dataset.view)));
document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => lightMode(b.dataset.light)));
$('#space').addEventListener('change', e => e.target.value === 'exterior' ? flyTo('hero') : showInterior(e.target.value));
$('#landscape').addEventListener('change', e => { model.landscape.visible = e.target.checked; });
$('#autorotate').addEventListener('change', e => { flight.cancel(); controls.autoRotate = e.target.checked; if (reduced && e.target.checked) toast('Slow orbit enabled. Turn it off at any time.'); });
$('#clay').addEventListener('change', e => setClay(e.target.checked));
$('#floor-lights').addEventListener('change', () => syncAtmosphere(atmosphere.state));
$('#mist').addEventListener('input', e => atmosphere.setMist(parseFloat(e.target.value)));
$('#settings-toggle').addEventListener('click', () => setSettings($('#settings-body').hidden));
$('#reset').addEventListener('click', () => flyTo('hero'));
function zoom(factor) { flight.cancel(); const offset = camera.position.clone().sub(controls.target); offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance)); camera.position.copy(controls.target).add(offset); }
$('#zoom-in').addEventListener('click', () => zoom(0.83)); $('#zoom-out').addEventListener('click', () => zoom(1.2));
function orbit(angle) { flight.cancel(); const offset = camera.position.clone().sub(controls.target); offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle); camera.position.copy(controls.target).add(offset); }
$('#orbit-left').addEventListener('click', () => orbit(-0.22)); $('#orbit-right').addEventListener('click', () => orbit(0.22));
$('#fullscreen').addEventListener('click', async () => {
  const doc = document, el = document.documentElement;
  try {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) await (doc.exitFullscreen?.() || doc.webkitExitFullscreen?.());
    else await (el.requestFullscreen?.() || el.webkitRequestFullscreen?.());
  } catch { toast('Use your browser’s fullscreen command to expand the viewer.'); }
});
const dialog = $('#about-dialog');
$('#about-button').addEventListener('click', () => dialog.showModal()); $('.dialog-close').addEventListener('click', () => dialog.close()); $('#close-notes').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });

// ---------------------------------------------------------------------------
// Stills: any size, optional depth of field and lens pass. Used by the 4K button and the render script.
async function renderStill({ width = 3840, height = 2160, dof = null, lens = true, type = 'image/png', quality: q = 0.92 } = {}) {
  if (capturing) throw new Error('Capture in progress');
  capturing = true; quality.pause(true);
  const oldSize = renderer.getSize(new THREE.Vector2()), oldPixel = renderer.getPixelRatio(), oldAspect = camera.aspect;
  try {
    renderer.setPixelRatio(1); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    post.setSize(width, height, 1);
    const wasPost = post.state.enabled, wasAO = post.state.ao, wasBloom = post.state.bloom;
    post.setEnabled(true); post.setAO(true); post.setBloom(true);
    if (dof) post.setDOF(dof); post.setLens(!!lens, typeof lens === 'object' ? lens : {});
    lake.forceUpdate = true;
    atmosphere.sun.shadow.needsUpdate = true;
    post.render(0.016); post.render(0.016);
    const blob = await new Promise((resolve, reject) => renderer.domElement.toBlob(b => (b ? resolve(b) : reject(new Error('Empty capture'))), type, q));
    post.setEnabled(wasPost); post.setAO(wasAO); post.setBloom(wasBloom);
    return blob;
  } finally {
    post.setDOF(null); post.setLens(false);
    renderer.setPixelRatio(oldPixel); renderer.setSize(oldSize.x, oldSize.y, false); camera.aspect = oldAspect; camera.updateProjectionMatrix(); post.setSize(oldSize.x, oldSize.y, oldPixel);
    capturing = false; quality.pause(false); updateResolution();
  }
}
async function capture4K(download = true) {
  $('#capture').disabled = true; toast('Rendering your 4K image…');
  try { const blob = await renderStill({ width: 3840, height: 2160, lens: true }); if (download) saveBlob(blob, `Lakeside-Pavilion-${currentView}-${atmosphereMode}-4K.png`); toast('4K image ready · 3840 × 2160 pixels'); return blob; }
  catch (err) { console.error(err); toast('Could not export at 4K. Try closing other graphics-heavy tabs.'); throw err; }
  finally { $('#capture').disabled = false; }
}
function saveBlob(blob, name) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000); }
$('#capture').addEventListener('click', () => capture4K().catch(() => {}));
$('#export-model').addEventListener('click', async () => {
  if (exporting) return; exporting = true; $('#export-model').disabled = true; toast('Packaging the 3D model. This may take a moment…'); await new Promise(resolve => requestAnimationFrame(resolve));
  const hidden = []; const wasVisible = model.root.visible, buildingWasVisible = model.building.visible;
  try {
    model.root.traverse(obj => { if (obj.userData.excludeFromExport || obj.isSkinnedMesh) { hidden.push([obj, obj.visible]); obj.visible = false; } });
    model.root.visible = true; model.building.visible = true;
    const exporter = new GLTFExporter(); const binary = await exporter.parseAsync(model.root, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
    saveBlob(new Blob([binary], { type: 'model/gltf-binary' }), 'Lakeside-Pavilion-Concept.glb'); toast('3D model downloaded · licensed scanned people excluded');
  } catch (err) { console.error(err); toast('Model export failed. Please reload the viewer and try again.'); }
  finally { for (const [obj, visible] of hidden) obj.visible = visible; model.root.visible = wasVisible; model.building.visible = buildingWasVisible; exporting = false; $('#export-model').disabled = false; }
});
window.addEventListener('resize', () => { if (capturing) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applyQuality(quality.settings(quality.state.tier), quality.state.tier, 'resize'); });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); toast('Graphics connection interrupted. Reload the page to restore the model.'); });
window.addEventListener('keydown', e => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || dialog.open) return; if (e.key.toLowerCase() === 'h') flyTo('hero'); if (e.key === '+' || e.key === '=') zoom(0.88); if (e.key === '-') zoom(1.14); if (e.key === ' ' && tour) { e.preventDefault(); tour.toggle(); updateTourButton(); } });

// ---------------------------------------------------------------------------
// Scenes (embedded landing-page modes)
let scenes = null;

// ---------------------------------------------------------------------------
// Render loop
let previous = performance.now(), frameIndex = 0;
function animate(now) {
  if (document.hidden || capturing) { previous = now; return; }
  const dt = Math.min((now - previous) / 1000, 0.05); previous = now; frameIndex++;
  flight.update(now);
  scenes?.update(dt);
  controls.update(dt);
  traffic.update(dt, $('#moving-traffic').checked);
  const near = Math.max(0.12, camera.position.distanceTo(controls.target) / 220);
  if (Math.abs(camera.near - near) > 0.02) { camera.near = near; camera.updateProjectionMatrix(); }
  if (!reduced) { lake.material.uniforms.time.value += dt * 0.36; normals.offset.x += dt * 0.003; normals.offset.y += dt * 0.0017; }
  atmosphere.update(dt); context.update(dt); materialsPass?.update(dt);
  vegetation?.update?.(dt, camera); impostors?.update?.(camera);
  peopleSystem?.update?.(dt, camera);
  interiors.update?.(dt, { evening: atmosphere.state.lamps > 0.5, time: now / 1000 });
  interiors.updateCutaway(camera);
  progress?.update(dt, camera);
  updateAnnotations();
  if (vr?.active) renderer.render(scene, camera); else post.render(dt); // XR sessions bypass the composer
  quality.frame(dt);
}

// ---------------------------------------------------------------------------
// Start
if (reduced) $('#moving-traffic').checked = false;
status('Loading sky, materials and planting…');
scenes = createScenes({ params, camera, controls, flight, atmosphere, post, quality, lightMode, api });
// `mode=` historically selected lighting; it now also accepts built|progress. `lighting=` is the explicit name.
const modeParam = params.get('mode');
const modelParam = modeParam === 'progress' || modeParam === 'built' ? modeParam : 'built';
const lightingParam = params.get('lighting') || (MODE_TIMES[modeParam] ? modeParam : null);
const initialMode = lightingParam && MODE_TIMES[lightingParam] ? lightingParam : modelParam === 'progress' ? 'day' : 'golden';
await Promise.allSettled(loadingTasks);
progress = createProgress({ scene, model, renderer, post, reduced, lake, traffic, getPeopleGroup: () => window.__peopleStats?.group || null });
buildProgressUI();
vr = createVR({ renderer, scene, camera, button: $('#vr-button'), toast, onRequest: ({ supported }) => api.post({ type: 'vrRequested', unit: currentUnit, supported: !!supported, enabled: VR_ENABLED }), onSessionStart: () => { controls.enabled = false; }, onSessionEnd: () => { controls.enabled = !scenes.active; } });
if (embedMode && !scenes.active) { $('#unit-chip').hidden = false; }
await lightMode(initialMode, { silent: true });
if (scenes.active) await scenes.init();
else {
  if (params.get('unit')) setUnit(params.get('unit'), { immediate: true });
  else flyTo(params.get('view') && views[params.get('view')] ? params.get('view') : 'hero', true);
  if (modelParam === 'progress') { setModelMode('progress', { immediate: true, silent: true }); if (params.has('progress')) progress.set(parseFloat(params.get('progress')), { immediate: true }); }
}
if (params.get('mist')) atmosphere.setMist(parseFloat(params.get('mist')));
if (params.get('time')) { await atmosphere.preloadAll(); atmosphere.setTime(parseFloat(params.get('time'))); }
if (mobile || scenes.embed) setSettings(false);
quality.init();
status('Compiling shaders…');
await renderer.compileAsync(scene, camera);
post.render(0.016);
renderer.setAnimationLoop(animate); // setAnimationLoop (not rAF) so a WebXR session can take over the loop later
$('#loading').classList.add('done'); setTimeout(() => { $('#loading').hidden = true; }, 900);
if (!scenes.active) api.post({ type: 'ready', ...publicState() });

window.__pavilion = {
  ready: true, scene, camera, controls, renderer, model, traffic, interiors, atmosphere, post, quality, flight, context, views, SCENES, scenes,
  showInterior, flyTo, lightMode, capture4K, renderStill, toast,
  setUnit, setModelMode, setProgress, UNITS, PHASES, get progress() { return progress; }, get vr() { return vr; }, api,
  setTime: t => atmosphere.setTime(t), setMist: m => atmosphere.setMist(m), preloadSkies: () => atmosphere.preloadAll(),
  setCamera: (position, target, fov) => { flight.cancel(); stopTour(); camera.position.set(...position); controls.target.set(...target); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.lookAt(controls.target); },
  scrubApproach: t => { const s = SCENES.approach; const path = makePath(s.eye, s.look); flight.scrub(path, t); camera.lookAt(controls.target); },
  hideUI: () => document.body.classList.add('embed'),
  get people() { return peopleSystem; },
  getState: () => ({ view: currentView, unit: currentUnit, mode: modelMode, progress: progress?.percent ?? 0, phase: progress?.info().phase.id, atmosphere: atmosphereMode, time: atmosphere.state.time, mist: atmosphere.state.mist, clay, tier: quality.state.tier, fps: Math.round(quality.fps()), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, canvas: [renderer.domElement.width, renderer.domElement.height], camera: camera.position.toArray(), target: controls.target.toArray() }),
};

function makeWaterNormals() {
  const size = 512, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2; let dx = 0, dy = 0;
    for (let k = 1; k < 7; k++) { const a = u * (k * 3) + v * (k % 2 ? 2 : -3), b = u * (k % 3 + 1) - v * k * 4; dx += Math.cos(a) * 0.052 + Math.cos(b) * 0.038; dy += Math.sin(a) * 0.04 - Math.sin(b) * 0.048; }
    const n = new THREE.Vector3(dx, dy, 1).normalize(), i = (y * size + x) * 4;
    data[i] = (n.x * 0.5 + 0.5) * 255; data[i + 1] = (n.y * 0.5 + 0.5) * 255; data[i + 2] = (n.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
