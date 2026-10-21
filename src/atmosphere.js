import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// Physically-plausible sky, sun, fog and mist for Lakeside Pavilion.
// Five CC0 Poly Haven pure-sky HDRIs drive both the visible sky and the
// image-based lighting. A continuous "time" value (0 = early morning, 1 = night)
// interpolates every numeric parameter and cross-fades between the two nearest
// skies, so the landing site can scrub a whole day with one scroll value.

const SKIES = {
  morning: '/environment/kloofendal_43d_clear_puresky_2k.hdr',
  day: '/environment/kloofendal_28d_misty_puresky_2k.hdr',
  golden: '/environment/qwantani_sunset_puresky_2k.hdr',
  dusk: '/environment/qwantani_dusk_2_puresky_2k.hdr',
  night: '/environment/qwantani_night_puresky_2k.hdr',
};

// Keyframes along the day. Azimuth is measured from +x toward −z (east → south
// → west for a lake that lies to the south, +z). Elevation in degrees.
const KEYS = [
  { t: 0.00, sky: 'morning', az: 160, el: 14, sun: 0xffd9b0, sunI: 2.3, hemiSky: 0xbfd6e8, hemiGround: 0x8d8c73, hemiI: 0.55, fill: 0.25, exposure: 0.7, env: 0.6, skyI: 0.9, fog: 0xd9e0dd, fogD: 0.00052, haze: 0.32, glow: 0.35, lamps: 0.0, water: 0x27697b, waterSun: 0xffe7c9 },
  { t: 0.28, sky: 'day', az: 120, el: 62, sun: 0xfff4e6, sunI: 3.0, hemiSky: 0xc9dbe6, hemiGround: 0x9a9680, hemiI: 0.6, fill: 0.28, exposure: 0.6, env: 0.68, skyI: 0.9, fog: 0xd3dfe3, fogD: 0.0007, haze: 0.48, glow: 0.2, lamps: 0.0, water: 0x2b7589, waterSun: 0xfff3dc },
  { t: 0.52, sky: 'morning', az: 40, el: 38, sun: 0xfff0dc, sunI: 2.8, hemiSky: 0xc4d9ea, hemiGround: 0x938f78, hemiI: 0.58, fill: 0.27, exposure: 0.64, env: 0.65, skyI: 0.9, fog: 0xd8e1e2, fogD: 0.00058, haze: 0.36, glow: 0.25, lamps: 0.0, water: 0x286b7d, waterSun: 0xffefd6 },
  { t: 0.72, sky: 'golden', az: 15, el: 7, sun: 0xffc98a, sunI: 2.4, hemiSky: 0xd9c6b8, hemiGround: 0x7d6e5a, hemiI: 0.48, fill: 0.22, exposure: 0.62, env: 0.58, skyI: 0.9, fog: 0xe3cfb9, fogD: 0.00064, haze: 0.42, glow: 0.8, lamps: 0.35, water: 0x1b4d5e, waterSun: 0xffc48a },
  { t: 0.88, sky: 'dusk', az: 5, el: -3, sun: 0xffa870, sunI: 0.7, hemiSky: 0x6f84a6, hemiGround: 0x403c38, hemiI: 0.4, fill: 0.16, exposure: 0.8, env: 0.34, skyI: 0.85, tint: 0xc9c4d8, fog: 0x55657e, fogD: 0.00058, haze: 0.34, glow: 2.6, lamps: 1.0, water: 0x0f2d3f, waterSun: 0xd9b48a },
  { t: 1.00, sky: 'night', az: 220, el: 35, sun: 0x8fa5cf, sunI: 0.3, hemiSky: 0x2d3b55, hemiGround: 0x1a1a1c, hemiI: 0.28, fill: 0.1, exposure: 1.0, env: 0.24, skyI: 1.4, tint: 0x6d85c4, fog: 0x161e2c, fogD: 0.00048, haze: 0.42, glow: 3.2, lamps: 1.0, water: 0x0a1c28, waterSun: 0x9fb4d6 },
];

export const MODE_TIMES = { day: 0.28, golden: 0.72, blue: 0.9, night: 1.0, morning: 0.03, afternoon: 0.52 };

function lerpColor(a, b, t) { return new THREE.Color().copy(a).lerp(b, t); }

export function createAtmosphere(scene, renderer, { reduced = false } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const loader = new HDRLoader();
  const skies = {}; // name -> { texture, env, sunDir }
  let pending = {};

  // --- Lights -------------------------------------------------------------
  const sun = new THREE.DirectionalLight(0xffead1, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 2.5;
  sun.target.position.set(0, 20, 0);
  scene.add(sun, sun.target);
  const hemisphere = new THREE.HemisphereLight(0xc1dcec, 0x9b987b, 1.0);
  scene.add(hemisphere);
  const fill = new THREE.DirectionalLight(0x92c4dd, 0.4);
  fill.position.set(140, 90, -120);
  scene.add(fill);
  scene.fog = new THREE.FogExp2(0xd3dfe3, 0.0007);

  // Site-fitted shadow frustum (the lake and far context need no shadows).
  const SITE = new THREE.Box3(new THREE.Vector3(-165, -1, -150), new THREE.Vector3(165, 92, 100));
  let shadowBox = SITE.clone();
  function fitShadows(box = SITE) {
    shadowBox = box.clone();
    const dir = sun.position.clone().sub(sun.target.position).normalize();
    const center = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() * 0.5;
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(dir, Math.max(radius * 2.2, 60));
    const cam = sun.shadow.camera;
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near = 1; cam.far = radius * 4.4 + 60;
    cam.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
  }

  // --- Sky dome -----------------------------------------------------------
  const skyUniforms = {
    skyA: { value: null }, skyB: { value: null }, mixAB: { value: 0 },
    rotA: { value: 0 }, rotB: { value: 0 }, intensity: { value: 1 }, tint: { value: new THREE.Color(0xffffff) },
    hazeColor: { value: new THREE.Color(0xd3dfe3) }, haze: { value: 0.6 },
    mist: { value: 0 },
  };
  const skyMaterial = new THREE.ShaderMaterial({
    name: 'HDR sky dome',
    uniforms: skyUniforms,
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D skyA; uniform sampler2D skyB; uniform float mixAB; uniform float rotA; uniform float rotB; uniform float intensity; uniform vec3 tint;
      uniform vec3 hazeColor; uniform float haze; uniform float mist;
      varying vec3 vDir;
      vec2 equirect(vec3 d, float rot){ float a = atan(d.z, d.x) + rot; return vec2(a / 6.28318530718 + 0.5, asin(clamp(d.y,-1.0,1.0)) / 3.14159265359 + 0.5); }
      void main(){
        vec3 d = normalize(vDir);
        vec3 a = texture2D(skyA, equirect(d, rotA)).rgb;
        vec3 b = texture2D(skyB, equirect(d, rotB)).rgb;
        vec3 c = mix(a, b, mixAB) * intensity * tint;
        float up = clamp(d.y, 0.0, 1.0);
        float h = pow(1.0 - up, 6.0) * haze + mist * pow(1.0 - up, 2.0) * 0.85;
        c = mix(c, hazeColor, clamp(h, 0.0, 1.0));
        if (d.y < 0.0) c = mix(hazeColor, c, 0.5) * (1.0 - clamp(-d.y * 4.0, 0.0, 0.6));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 24), skyMaterial);
  skyDome.name = 'HDR sky dome';
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // --- Mist layers (fadeable lake fog) -----------------------------------
  const mist = createMist(reduced);
  scene.add(mist.group);

  // --- Night lamps --------------------------------------------------------
  const lamps = new THREE.Group(); lamps.name = 'Night lighting'; scene.add(lamps);
  const lampLights = [];
  for (const [x, y, z, intensity, distance, color] of [
    [0, 4.5, 44, 160, 34, 0xffc98a], [-31, 25.8, 22, 70, 24, 0xffbe80], [31, 25.8, 22, 70, 24, 0xffbe80], [0, 25.4, -13, 60, 26, 0x9ad8ff], [0, 25.4, 18, 60, 22, 0x9ad8ff],
    [-60, 3.4, 68, 55, 20, 0xffd0a0], [60, 3.4, 68, 55, 20, 0xffd0a0], [-20, 3.4, 70, 45, 18, 0xffd0a0], [20, 3.4, 70, 45, 18, 0xffd0a0],
    [0, 5.4, -52, 90, 26, 0xffd3a6], [-40, 3.5, -82, 40, 18, 0xffd3a6], [40, 3.5, -82, 40, 18, 0xffd3a6], [0, 79, -7, 40, 18, 0xffd8b0],
  ]) {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(x, y, z); lamps.add(l); lampLights.push({ light: l, intensity });
  }

  // --- State --------------------------------------------------------------
  const state = { time: 0.28, mist: 0, glow: 0, lamps: 0, key: KEYS[1], water: new THREE.Color(0x1f5d6d), waterSun: new THREE.Color(0xfff3dc), sunDirection: new THREE.Vector3(0, 1, 0), quality: { shadows: true, lamps: true } };
  const listeners = new Set();

  function sunDirectionFor(az, el) {
    const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
    return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), -Math.cos(e) * Math.sin(a));
  }

  // Find the brightest pixel of an equirect HDR (the sun) so the dome can be
  // rotated to put the photographed sun exactly where the directional light is.
  function findSun(texture) {
    const { data, width, height } = texture.image;
    const half = data instanceof Uint16Array;
    let best = -1, bi = 0;
    const stride = 4, step = 3;
    for (let i = 0; i < width * height; i += step) {
      const o = i * stride;
      let r = data[o], g = data[o + 1], b = data[o + 2];
      if (half) { r = THREE.DataUtils.fromHalfFloat(r); g = THREE.DataUtils.fromHalfFloat(g); b = THREE.DataUtils.fromHalfFloat(b); }
      const l = r + g + b;
      if (l > best) { best = l; bi = i; }
    }
    const px = bi % width, py = Math.floor(bi / width);
    const u = px / width, v = py / height;
    // HDRLoader keeps rows top-first with flipY=true; v=1 is the zenith.
    const phi = (u - 0.5) * Math.PI * 2, theta = (v - 0.5) * Math.PI;
    return { dir: new THREE.Vector3(Math.cos(theta) * Math.cos(phi), Math.sin(theta), Math.cos(theta) * Math.sin(phi)), elevation: THREE.MathUtils.radToDeg(theta), luminance: best };
  }

  async function loadSky(name) {
    if (skies[name]) return skies[name];
    if (pending[name]) return pending[name];
    pending[name] = loader.loadAsync(SKIES[name]).then(texture => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter; texture.generateMipmaps = false;
      const sunInfo = findSun(texture);
      const env = pmrem.fromEquirectangular(texture).texture;
      skies[name] = { texture, env, sunInfo };
      delete pending[name];
      return skies[name];
    }).catch(err => { console.warn('Sky failed', name, err); delete pending[name]; return null; });
    return pending[name];
  }

  function rotationFor(name, az) {
    const s = skies[name]; if (!s) return 0;
    // Dome shader samples u = atan(d.z, d.x) + rot. Rotate so the HDR sun lands on azimuth az.
    const sunAz = Math.atan2(s.sunInfo.dir.z, s.sunInfo.dir.x);
    const wantAz = Math.atan2(-Math.sin(THREE.MathUtils.degToRad(az)), Math.cos(THREE.MathUtils.degToRad(az)));
    return sunAz - wantAz;
  }

  let currentEnvName = null;
  function applyEnvironment(name, intensity) {
    const s = skies[name]; if (!s) return;
    if (currentEnvName !== name) { scene.environment = s.env; currentEnvName = name; }
    scene.environmentIntensity = intensity;
  }

  function setTime(t) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    state.time = t;
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const f = THREE.MathUtils.smoothstep((t - a.t) / (b.t - a.t), 0, 1);
    const lerp = (k) => THREE.MathUtils.lerp(a[k], b[k], f);
    const col = (k) => lerpColor(new THREE.Color(a[k]), new THREE.Color(b[k]), f);
    // Sun: interpolate direction via slerp-ish normalisation.
    const da = sunDirectionFor(a.az, a.el), db = sunDirectionFor(b.az, b.el);
    const dir = da.multiplyScalar(1 - f).addScaledVector(db, f).normalize();
    if (dir.y < 0.02) dir.y = 0.02; dir.normalize();
    state.sunDirection.copy(dir);
    sun.color.copy(col('sun')); sun.intensity = lerp('sunI');
    hemisphere.color.copy(col('hemiSky')); hemisphere.groundColor.copy(col('hemiGround')); hemisphere.intensity = lerp('hemiI');
    fill.intensity = lerp('fill');
    renderer.toneMappingExposure = lerp('exposure');
    scene.fog.color.copy(col('fog'));
    scene.fog.density = lerp('fogD') * state.fogScale;
    skyUniforms.hazeColor.value.copy(scene.fog.color).multiplyScalar(0.88);
    skyUniforms.haze.value = lerp('haze');
    skyUniforms.intensity.value = lerp('skyI');
    skyUniforms.tint.value.copy(lerpColor(new THREE.Color(a.tint ?? 0xffffff), new THREE.Color(b.tint ?? 0xffffff), f));
    state.glow = lerp('glow'); state.lamps = lerp('lamps');
    state.water.copy(col('water')); state.waterSun.copy(col('waterSun'));
    state.key = f < 0.5 ? a : b;
    // Skies: A = a.sky, B = b.sky, cross-fade.
    skyUniforms.mixAB.value = a.sky === b.sky ? 0 : f;
    skyUniforms.skyA.value = skies[a.sky]?.texture || skyUniforms.skyA.value;
    skyUniforms.skyB.value = skies[b.sky]?.texture || skyUniforms.skyA.value;
    skyUniforms.rotA.value = rotationFor(a.sky, a.az);
    skyUniforms.rotB.value = rotationFor(b.sky, b.az);
    applyEnvironment(f < 0.5 ? a.sky : b.sky, lerp('env'));
    // Place the sun relative to the shadow box centre.
    const center = shadowBox.getCenter(new THREE.Vector3());
    const radius = shadowBox.getSize(new THREE.Vector3()).length() * 0.5;
    sun.position.copy(center).addScaledVector(dir, Math.max(radius * 2.2, 60));
    sun.target.position.copy(center);
    for (const { light, intensity } of lampLights) light.intensity = intensity * state.lamps * (state.quality.lamps ? 1 : 0);
    lamps.visible = state.lamps > 0.02 && state.quality.lamps;
    mist.setColor(scene.fog.color, state.time);
    for (const cb of listeners) cb(state);
  }
  state.fogScale = 1;

  async function setMode(mode) {
    const t = MODE_TIMES[mode] ?? MODE_TIMES.day;
    await ensureSkiesFor(t);
    setTime(t);
    return t;
  }

  function keysFor(t) { let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++; return [KEYS[i].sky, KEYS[i + 1].sky]; }
  async function ensureSkiesFor(t) { await Promise.all(keysFor(t).map(loadSky)); }
  async function preloadAll() { await Promise.all(Object.keys(SKIES).map(loadSky)); }

  function setMist(level) {
    state.mist = THREE.MathUtils.clamp(level, 0, 1);
    mist.setDensity(state.mist);
    skyUniforms.mist.value = state.mist;
    state.fogScale = (1 + state.mist * 5.5) * state.viewFogScale;
    setTime(state.time);
  }
  state.viewFogScale = 1;
  function setFogScale(k) { state.viewFogScale = k; state.fogScale = (1 + state.mist * 5.5) * k; setTime(state.time); }

  function setShadowQuality(size) {
    if (size <= 0) { sun.castShadow = false; return; }
    sun.castShadow = true;
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  }

  function update(dt) { mist.update(dt); }

  fitShadows(SITE);
  return {
    sun, hemisphere, fill, skyDome, lamps, mist, state, KEYS, MODE_TIMES,
    setTime, setMode, setMist, setFogScale, loadSky, preloadAll, ensureSkiesFor, fitShadows, siteBox: SITE, setShadowQuality,
    setLampsEnabled(on) { state.quality.lamps = on; setTime(state.time); },
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    update,
  };
}

// Three stacked noise planes over the lake with height falloff. Density 0..1.
function createMist(reduced) {
  const group = new THREE.Group(); group.name = 'Lake mist layers';
  const noise = makeNoiseTexture(512);
  const uniforms = { uTime: { value: 0 }, uDensity: { value: 0 }, uColor: { value: new THREE.Color(0xdde4e6) }, uNoise: { value: noise }, uNight: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    name: 'Lake mist', uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: true,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld; varying float vLayer;
      attribute float layer;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; vLayer = layer; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime; uniform float uDensity; uniform vec3 uColor; uniform sampler2D uNoise; uniform float uNight;
      varying vec2 vUv; varying vec3 vWorld; varying float vLayer;
      void main(){
        vec2 flow = vec2(uTime * 0.012, uTime * 0.006);
        float n1 = texture2D(uNoise, vUv * 6.0 + flow + vLayer * 0.37).r;
        float n2 = texture2D(uNoise, vUv * 13.0 - flow * 1.7 + vLayer * 0.11).r;
        float n = smoothstep(0.25, 0.95, n1 * 0.65 + n2 * 0.45);
        float dist = length(vWorld.xz);
        float edge = 1.0 - smoothstep(900.0, 1600.0, dist);
        // Thin the mist over the building so the towers emerge from it.
        float site = smoothstep(40.0, 150.0, length(vWorld.xz - vec2(0.0, 10.0)));
        float a = n * uDensity * edge * mix(0.35, 1.0, site) * (0.75 - vLayer * 0.18);
        gl_FragColor = vec4(uColor * (1.0 - uNight * 0.6), clamp(a, 0.0, 0.9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const heights = [1.5, 4.5, 9.5];
  heights.forEach((h, i) => {
    const geo = new THREE.PlaneGeometry(3200, 3200, 1, 1);
    const layer = new Float32Array(geo.attributes.position.count).fill(i);
    geo.setAttribute('layer', new THREE.BufferAttribute(layer, 1));
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, h, 60); mesh.renderOrder = 5; mesh.frustumCulled = false;
    mesh.name = `Mist layer ${i}`; group.add(mesh);
  });
  group.visible = false;
  return {
    group, material,
    setDensity(d) { uniforms.uDensity.value = d; group.visible = d > 0.01; },
    setColor(c, time) { uniforms.uColor.value.copy(c).lerp(new THREE.Color(0xffffff), 0.35); uniforms.uNight.value = THREE.MathUtils.smoothstep(time, 0.8, 1); },
    update(dt) { if (!reduced) uniforms.uTime.value += dt; },
  };
}

function makeNoiseTexture(size) {
  const data = new Uint8Array(size * size * 4);
  let seed = 90211; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // Tileable value noise with 4 octaves.
  const grid = (n) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const octaves = [8, 16, 32, 64].map(n => ({ n, g: grid(n) }));
  const sample = (g, n, x, y) => {
    const fx = x * n, fy = y * n, x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 * n + x0], d = g[y1 * n + x1];
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, amp = 0.5, total = 0;
    for (const { n, g } of octaves) { v += sample(g, n, x / size, y / size) * amp; total += amp; amp *= 0.5; }
    const i = (y * size + x) * 4; const b = Math.round(v / total * 255);
    data[i] = data[i + 1] = data[i + 2] = b; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
