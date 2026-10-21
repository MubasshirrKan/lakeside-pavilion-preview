import { defineConfig } from 'vite';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// <x-img slot="hero-night" alt="…" class="…" sizes="100vw" eager> → static <picture> markup
// built from src/generated/slots.json (written by scripts/images.mjs). No JavaScript needed at runtime.
function slotImages() {
  const file = resolve(__dirname, 'src/generated/slots.json');
  const load = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
  return {
    name: 'lp-slot-images',
    transformIndexHtml(html) {
      const slots = load();
      return html.replace(/<x-img\s+([^>]*?)\s*\/?>(?:<\/x-img>)?/g, (m, attrs) => {
        const a = {}; attrs.replace(/([\w-]+)(?:="([^"]*)")?/g, (_, k, v) => { a[k] = v ?? true; return ''; });
        const s = slots[a.slot];
        if (!s) return `<img class="${a.class || ''}" alt="${a.alt || ''}" data-slot="${a.slot}" data-missing="true">`;
        const set = ext => s.files[ext].map(f => `/${f.f} ${f.w}w`).join(', ');
        const mid = s.files.webp[Math.min(s.files.webp.length - 1, Math.max(0, s.files.webp.findIndex(f => f.w >= 1280)))] || s.files.webp[s.files.webp.length - 1];
        const eager = 'eager' in a;
        const sizes = a.sizes || '100vw';
        const extra = Object.entries(a).filter(([k]) => !['slot', 'alt', 'class', 'sizes', 'eager', 'pclass', 'video'].includes(k)).map(([k, v]) => v === true ? k : `${k}="${v}"`).join(' ');
        return `<picture class="${a.pclass || ''}" data-slot="${a.slot}"${'video' in a ? ' data-video-slot="' + a.slot + '"' : ''}>` +
          `<source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">` +
          `<source type="image/webp" srcset="${set('webp')}" sizes="${sizes}">` +
          `<img src="/${mid.f}" width="${s.w}" height="${s.h}" alt="${a.alt || ''}" class="${a.class || ''}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''} ${extra}></picture>`;
      });
    },
  };
}

export default defineConfig({
  plugins: [slotImages()],
  server: { fs: { allow: ['..'] }, proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } } },
  build: { target: 'es2020', sourcemap: false, rollupOptions: { output: { manualChunks: { three: ['three'], gsap: ['gsap', 'gsap/ScrollTrigger'] } } } },
});
