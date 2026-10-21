// Curved WebGL image wall (video t13.5s–t17.5s, MOTION-SPEC T8–T10).
// Tiles are planes bent onto a cylinder around the camera in the vertex shader; `curve` 1 = cylinder, 0 = flat.
import * as THREE from 'three';

const VERT = /* glsl */`
  uniform float uCurve; uniform float uRadius; uniform float uAngle; uniform float uRow; uniform float uRot;
  uniform vec2 uSize; varying vec2 vUv;
  void main() {
    vUv = uv;
    float a = uAngle + uRot + position.x * uSize.x / uRadius;      // angle on the cylinder
    vec3 curved = vec3(sin(a) * uRadius, uRow + position.y * uSize.y, -cos(a) * uRadius);
    vec3 flatP = vec3((uAngle + uRot) * uRadius + position.x * uSize.x, uRow + position.y * uSize.y, -uRadius);
    vec3 p = mix(flatP, curved, uCurve);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAG = /* glsl */`
  precision highp float; uniform sampler2D uMap; uniform float uFade; varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    float lum = dot(c.rgb, vec3(.299,.587,.114));
    vec3 g = mix(vec3(lum), c.rgb, .86);                 // slight desaturation
    g = g * .94 + .04;                                    // lifted blacks, softer highlights
    g *= vec3(1.03, 1.0, .96);                            // warm
    float r = 10.0; vec2 d = abs(vUv - .5) * 2.0;         // rounded corners
    float corner = smoothstep(0.0, .06, 1.0 - max(d.x, d.y));
    gl_FragColor = vec4(g, corner * uFade);
  }`;

export function createWall(canvas, images, { rows = 3, cols = 4 } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x07090a, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  camera.position.set(0, 0, 0.001);
  const group = new THREE.Group(); scene.add(group);

  const R = 2.2;                       // cylinder radius ≈ 1.6 × viewport width at the chosen fov
  const tileW = 0.92, tileH = 0.58, gap = 0.04;
  const angW = (tileW + gap) / R;
  const rowY = [tileH + gap, 0, -(tileH + gap)];
  const parallax = [1.0, 0.8, 1.1];     // top / middle / bottom row travel (spec T9a)
  const repeat = 2;                     // wall is 2 × cols tiles wide so it can scroll without a visible seam
  const mats = [];
  const loader = new THREE.TextureLoader();
  const geo = new THREE.PlaneGeometry(1, 1, 16, 4);
  let i = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols * repeat; c++) {
    const src = images[(r * cols + c) % images.length];
    const tex = loader.load(src, () => { needs = true; });
    tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, uniforms: {
      uMap: { value: tex }, uCurve: { value: 1 }, uRadius: { value: R }, uAngle: { value: (c - (cols * repeat - 1) / 2) * angW }, uRow: { value: rowY[r] }, uRot: { value: 0 }, uSize: { value: new THREE.Vector2(tileW, tileH) }, uFade: { value: 1 } } });
    mat.userData.row = r;
    mats.push(mat);
    group.add(new THREE.Mesh(geo, mat)); i++;
  }
  const totalAngle = angW * cols;      // one full set of tiles = travel over the section
  let needs = true, progress = 0, curve = 1, fade = 1, running = false, rafId = 0;

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true;
  }
  function render() {
    rafId = 0;
    if (!needs) { if (running) rafId = requestAnimationFrame(render); return; }
    needs = false;
    for (const m of mats) { m.uniforms.uRot.value = -progress * totalAngle * parallax[m.userData.row] + totalAngle * 0.5 * (parallax[m.userData.row] - 1); m.uniforms.uCurve.value = curve; m.uniforms.uFade.value = fade; }
    renderer.render(scene, camera);
    if (running) rafId = requestAnimationFrame(render);
  }
  addEventListener('resize', resize, { passive: true }); resize();
  return {
    setProgress(p) { if (p !== progress) { progress = p; needs = true; } },
    setCurve(c) { if (c !== curve) { curve = c; needs = true; } },
    setFade(f) { if (f !== fade) { fade = f; needs = true; } },
    setScale(s) { if (group.scale.x !== s) { group.scale.setScalar(s); needs = true; } },
    start() { if (!running) { running = true; needs = true; render(); } },
    stop() { running = false; if (rafId) cancelAnimationFrame(rafId); rafId = 0; },
    dispose() { this.stop(); renderer.dispose(); },
  };
}
