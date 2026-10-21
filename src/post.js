import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// HDR post pipeline: MSAA render → ground-truth AO → bloom (lights only) →
// optional depth of field + lens pass (stills) → ACES filmic output.
// Everything can be switched off by the adaptive-quality monitor.

const LensShader = {
  name: 'LensShader',
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.28 }, aberration: { value: 0.0012 }, grain: { value: 0.015 }, seed: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse; uniform float vignette; uniform float aberration; uniform float grain; uniform float seed;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 off = c * r2 * aberration * 3.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      float v = 1.0 - vignette * smoothstep(0.15, 0.85, r2 * 2.2);
      col *= v;
      col += (hash(vUv * 1024.0) - 0.5) * grain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const renderPass = new RenderPass(scene, camera);
  const gtao = new GTAOPass(scene, camera, size.x, size.y);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.2, thickness: 1.0, scale: 1.0, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.55, 1.5);
  const bokeh = new BokehPass(scene, camera, { focus: 120, aperture: 0.00002, maxblur: 0.008 });
  bokeh.enabled = false;
  const lens = new ShaderPass(LensShader);
  lens.enabled = false;
  const output = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(gtao);
  composer.addPass(bloom);
  composer.addPass(bokeh);
  composer.addPass(lens);
  composer.addPass(output);

  const state = { ao: true, bloom: true, enabled: true, dof: false, lens: false, aoSuppressed: false };

  // GTAO renders normals/depth with an override material that ignores alpha
  // cut-outs, so leaf cards would occlude as solid squares. Hide alpha-tested
  // foliage during the AO pass only (it still receives colour from RenderPass).
  let cutouts = [], cutoutFrame = -1000, frame = 0;
  const collectCutouts = () => { cutouts = []; scene.traverse(o => { if (!o.isMesh || !o.material) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.alphaTest > 0 || (m.transparent && m.opacity < 0.6)) cutouts.push(o); }); };
  const gtaoRender = gtao.render.bind(gtao);
  gtao.render = function (...args) {
    if (frame - cutoutFrame > 90) { collectCutouts(); cutoutFrame = frame; }
    const hidden = [];
    for (const o of cutouts) if (o.visible) { o.visible = false; hidden.push(o); }
    try { gtaoRender(...args); } finally { for (const o of hidden) o.visible = true; }
  };

  function setSize(width, height, pixelRatio = renderer.getPixelRatio()) {
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
  }
  function setCamera(cam) { renderPass.camera = cam; gtao.camera = cam; bokeh.camera = cam; }
  function setAO(on) { state.ao = on; gtao.enabled = on && !state.aoSuppressed; }
  // Construction-progress mode clips geometry per material; the GTAO pre-pass renders with an
  // override material that ignores those planes, so AO is suspended while that mode is active.
  function suppressAO(on) { state.aoSuppressed = !!on; gtao.enabled = state.ao && !state.aoSuppressed; }
  function setBloom(on) { state.bloom = on; bloom.enabled = on; }
  function setDOF(options) {
    if (!options || options.enabled === false) { bokeh.enabled = false; state.dof = false; return; }
    state.dof = true; bokeh.enabled = true;
    const u = bokeh.uniforms;
    u.focus.value = options.focus ?? 120;
    u.aperture.value = options.aperture ?? 0.00002;
    u.maxblur.value = options.maxblur ?? 0.008;
  }
  function setLens(on, options = {}) {
    state.lens = on; lens.enabled = on;
    lens.uniforms.vignette.value = options.vignette ?? 0.28;
    lens.uniforms.aberration.value = options.aberration ?? 0.0012;
    lens.uniforms.grain.value = options.grain ?? 0.015;
  }
  function render(dt = 0.016) {
    frame++;
    lens.uniforms.seed.value = (lens.uniforms.seed.value + dt * 7) % 100;
    if (state.enabled) composer.render(dt); else renderer.render(scene, renderPass.camera);
  }
  return { composer, renderPass, gtao, bloom, bokeh, lens, output, state, setSize, setCamera, setAO, suppressAO, setBloom, setDOF, setLens, render,
    setEnabled(on) { state.enabled = on; } };
}
