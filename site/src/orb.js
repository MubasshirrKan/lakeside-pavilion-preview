// Voice orb renderer (plain ES module port of app/src/ai/orb.ts).
// Raw WebGL2 fragment shader: a lit sphere whose silhouette is displaced by fbm
// noise driven by two uniforms (mic level, output level), tinted per state.
// Falls back to a 2D canvas gradient when WebGL2 is missing.
// Reduced motion: no noise displacement, slow breathing only.

const VERT = `#version 300 es
precision highp float;
const vec2 pos[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUv;
void main(){ vec2 p = pos[gl_VertexID]; vUv = p; gl_Position = vec4(p,0.0,1.0); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime;
uniform float uMic;
uniform float uOut;
uniform float uReduced;
uniform vec3 uColorA;   // core
uniform vec3 uColorB;   // rim
uniform vec3 uGlow;     // halo
uniform float uAspect;

vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm(vec3 p){
  float f = 0.0; float a = 0.5;
  for(int i=0;i<4;i++){ f += a*snoise(p); p *= 2.02; a *= 0.5; }
  return f;
}

void main(){
  vec2 uv = vUv; uv.x *= uAspect;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float energy = clamp(uMic*1.1 + uOut*0.9, 0.0, 1.0);
  float breathe = 0.5 + 0.5*sin(uTime*0.9);
  float base = 0.56 + 0.025*breathe*(1.0 - uReduced) + 0.015*sin(uTime*0.35)*uReduced;
  // noise displacement around the silhouette (off in reduced motion)
  float amp = (0.035 + 0.11*energy) * (1.0 - uReduced);
  float speed = 0.35 + 1.4*energy;
  vec3 np = vec3(cos(ang)*1.6, sin(ang)*1.6, uTime*speed);
  float n = fbm(np + vec3(0.0, 0.0, uOut*2.0));
  float n2 = fbm(np*2.3 + vec3(7.1, 3.3, -uTime*speed*0.6)) * uMic;
  float radius = base + amp*n + 0.05*n2;
  float edge = fwidth(r)*1.5;
  float disc = 1.0 - smoothstep(radius - edge, radius + edge, r);

  // sphere shading
  float d = clamp(r / max(radius, 1e-3), 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - d*d));
  vec3 nrm = normalize(vec3(uv.x/max(radius,1e-3), uv.y/max(radius,1e-3), z));
  vec3 L = normalize(vec3(-0.45, 0.65, 0.7));
  float diff = clamp(dot(nrm, L), 0.0, 1.0);
  float fres = pow(1.0 - z, 2.2);
  // interior swirl
  float swirl = fbm(vec3(uv*2.4, uTime*0.25 + energy)) * 0.5 + 0.5;
  vec3 col = mix(uColorA, uColorB, swirl*0.6 + fres*0.6);
  col += diff*0.18 + pow(clamp(dot(reflect(-L, nrm), vec3(0.0,0.0,1.0)),0.0,1.0), 24.0)*0.35;
  col = mix(col, uGlow, fres*0.35);
  col += energy*0.08;

  // outer halo
  float halo = exp(-max(0.0, r - radius) * (9.0 - 4.0*energy)) * (0.35 + 0.45*energy);
  float ring = smoothstep(radius + 0.02 + 0.06*energy, radius, r) * (1.0 - disc);
  vec3 haloCol = uGlow * (halo + ring*0.25);

  float alpha = clamp(disc + halo*0.9, 0.0, 1.0);
  vec3 rgb = col*disc + haloCol*(1.0 - disc);
  outColor = vec4(rgb*alpha, alpha);
}`;

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Landing light-theme palettes (gold / sand / forest-teal).
const PALETTES = {
  idle: { a: hex('#B8954F'), b: hex('#F6F2EA'), glow: hex('#E7C990') },
  connecting: { a: hex('#8a857a'), b: hex('#F6F2EA'), glow: hex('#f3e3c3') },
  listening: { a: hex('#276e6b'), b: hex('#9ed1cb'), glow: hex('#8fd3c9') },
  thinking: { a: hex('#907451'), b: hex('#f3e3c3'), glow: hex('#e7c990') },
  speaking: { a: hex('#1d5856'), b: hex('#e7c990'), glow: hex('#f3e3c3') },
  ended: { a: hex('#6B6861'), b: hex('#EFE9DD'), glow: hex('#EFE9DD') },
  error: { a: hex('#8B2E2E'), b: hex('#f9e4e1'), glow: hex('#f9e4e1') },
};

export class OrbRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {boolean} reducedMotion
   */
  constructor(canvas, reducedMotion) {
    this.canvas = canvas;
    this.reduced = !!reducedMotion;
    this.gl = null;
    this.ctx2d = null;
    this.program = null;
    this.uniforms = {};
    this.raf = 0;
    this.start = performance.now();
    this.levels = { mic: 0, out: 0 };
    this.smooth = { mic: 0, out: 0 };
    this.state = 'idle';
    this.color = { a: [...PALETTES.idle.a], b: [...PALETTES.idle.b], glow: [...PALETTES.idle.glow] };
    this.disposed = false;
    this.lastFrame = 0;
    this.fallbackCanvas = null;

    try {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
      this.gl = gl && !gl.isContextLost() ? gl : null;
    } catch {
      this.gl = null;
    }
    if (this.gl) {
      try {
        this.initGl(this.gl);
      } catch (e) {
        console.warn('[orb] WebGL2 init failed, using 2D fallback', e);
        this.gl = null;
      }
    }
    if (!this.gl) {
      // A canvas that has handed out a WebGL context cannot provide a 2D one;
      // draw on a sibling canvas instead and hide the original.
      const c2 = document.createElement('canvas');
      c2.className = canvas.className;
      c2.setAttribute('aria-hidden', 'true');
      canvas.style.display = 'none';
      canvas.insertAdjacentElement('afterend', c2);
      this.fallbackCanvas = c2;
      this.ctx2d = c2.getContext('2d');
    }
    this.resize();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** The canvas actually being drawn on. */
  get target() {
    return this.fallbackCanvas || this.canvas;
  }

  /** True when the WebGL2 path is active (exposed for diagnostics). */
  get usesWebGL() {
    return !!this.gl;
  }

  setLevels(levels) {
    this.levels = { mic: levels?.mic || 0, out: levels?.out || 0 };
  }

  setState(state) {
    this.state = PALETTES[state] ? state : 'idle';
  }

  setReducedMotion(reduced) {
    this.reduced = !!reduced;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const el = this.target;
    const w = Math.max(1, Math.round(el.clientWidth * dpr));
    const h = Math.max(1, Math.round(el.clientHeight * dpr));
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
      this.gl?.viewport(0, 0, w, h);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.gl && this.program) {
      this.gl.deleteProgram(this.program);
      this.program = null;
    }
    if (this.fallbackCanvas) {
      this.fallbackCanvas.remove();
      this.fallbackCanvas = null;
      this.canvas.style.display = '';
    }
  }

  initGl(gl) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader error');
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link error');
    gl.useProgram(prog);
    this.program = prog;
    for (const u of ['uTime', 'uMic', 'uOut', 'uReduced', 'uColorA', 'uColorB', 'uGlow', 'uAspect']) this.uniforms[u] = gl.getUniformLocation(prog, u);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  loop(now) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    // Reduced motion: ~20 fps is plenty for a slow breath.
    if (this.reduced && now - this.lastFrame < 50) return;
    this.lastFrame = now;
    this.resize();
    // smooth levels (fast attack, slow release)
    const s = this.smooth;
    const l = this.levels;
    s.mic += (l.mic - s.mic) * (l.mic > s.mic ? 0.45 : 0.12);
    s.out += (l.out - s.out) * (l.out > s.out ? 0.45 : 0.1);
    // ease colours toward the state palette
    const target = PALETTES[this.state] || PALETTES.idle;
    for (const k of ['a', 'b', 'glow']) {
      const c = this.color[k];
      for (let i = 0; i < 3; i++) c[i] += (target[k][i] - c[i]) * 0.06;
    }
    const t = (now - this.start) / 1000;
    if (this.gl) this.drawGl(this.gl, t);
    else if (this.ctx2d) this.draw2d(this.ctx2d, t);
  }

  drawGl(gl, t) {
    const u = this.uniforms;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uMic, this.state === 'listening' || this.state === 'idle' ? this.smooth.mic : this.smooth.mic * 0.4);
    gl.uniform1f(u.uOut, this.state === 'thinking' ? 0.25 + 0.15 * Math.sin(t * 3) : this.smooth.out);
    gl.uniform1f(u.uReduced, this.reduced ? 1 : 0);
    gl.uniform3fv(u.uColorA, this.color.a);
    gl.uniform3fv(u.uColorB, this.color.b);
    gl.uniform3fv(u.uGlow, this.color.glow);
    gl.uniform1f(u.uAspect, this.canvas.width / this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  draw2d(ctx, t) {
    const { width: w, height: h } = this.target;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const energy = Math.min(1, this.smooth.mic + this.smooth.out);
    const breathe = this.reduced ? 0.01 * Math.sin(t * 0.35) : 0.02 * Math.sin(t * 0.9);
    const R = Math.min(w, h) * (0.28 + breathe + (this.reduced ? 0 : 0.05 * energy));
    const rgb = (c) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
    const rgba = (c, a) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
    const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * (1.6 + energy * 0.5));
    halo.addColorStop(0, rgba(this.color.glow, 0.5));
    halo.addColorStop(1, rgba(this.color.glow, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    if (this.reduced) ctx.arc(cx, cy, R, 0, Math.PI * 2);
    else {
      const N = 96;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const wob = Math.sin(a * 3 + t * 2) * 0.03 + Math.sin(a * 5 - t * 3.1) * 0.02 * energy * 4;
        const rr = R * (1 + wob);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, rgb(this.color.b));
    g.addColorStop(1, rgb(this.color.a));
    ctx.fillStyle = g;
    ctx.fill();
  }
}
