// Exports every slot in site/image-slots.json to site/public/img/<slot>-<w>.{avif,webp}
// and writes site/src/generated/slots.json (used by the <x-img> HTML transform in vite.config.js).
// Sources are the generated photographs only (assets/generated/**). Missing sources are reported and
// the slot is left out, so the page shows a visible `data-missing` placeholder instead of a stale image.
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync, readdirSync, unlinkSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(resolve(SITE, 'image-slots.json'), 'utf8'));
const OUT = resolve(SITE, 'public/img');
const GEN = resolve(SITE, 'src/generated');
mkdirSync(OUT, { recursive: true }); mkdirSync(GEN, { recursive: true });
const only = new Set(process.argv.slice(2).filter(a => !a.startsWith('--')));
const force = process.argv.includes('--force');
const prev = existsSync(resolve(GEN, 'slots.json')) ? JSON.parse(readFileSync(resolve(GEN, 'slots.json'), 'utf8')) : {};
const FORMATS = { avif: { quality: 56, effort: 4 }, webp: { quality: 80, effort: 4 } };

const out = {};
const missing = [];
for (const [slot, s] of Object.entries(cfg.slots)) {
  const src = resolve(SITE, s.src);
  if (!existsSync(src)) {
    // Preview repositories ship optimized exports, not private/full-resolution originals.
    const saved = prev[slot];
    if (saved && saved.aspect === s.aspect && saved.focus === s.focus && ['avif', 'webp'].every(ext => saved.files?.[ext]?.length && saved.files[ext].every(f => existsSync(resolve(SITE, 'public', f.f))))) {
      out[slot] = { ...saved, src: s.src }; continue;
    }
    missing.push(`${slot} (${s.src})`); continue;
  }
  if (only.size && !only.has(slot)) { if (prev[slot]) out[slot] = prev[slot]; continue; }
  const mtime = statSync(src).mtimeMs;
  if (!force && prev[slot] && prev[slot].src === src && prev[slot].mtime === mtime && prev[slot].aspect === s.aspect && prev[slot].focus === s.focus && prev[slot].files?.webp?.every(f => existsSync(resolve(SITE, 'public', f.f)))) { out[slot] = prev[slot]; continue; }
  const meta = await sharp(src, { limitInputPixels: false }).metadata();
  const [aw, ah] = s.aspect.split(':').map(Number);
  let left = 0, top = 0, width = meta.width, height = meta.height;
  const target = aw / ah;
  if (width / height > target) { const w2 = Math.round(height * target); const fx = typeof s.focus === 'number' ? s.focus : 0.5; left += Math.round(Math.min(Math.max(fx * width - w2 / 2, 0), width - w2)); width = w2; }
  else { const h2 = Math.round(width / target); top += Math.round((height - h2) / 2); height = h2; }
  const widths = s.widths.filter(w => w <= width * 1.05);
  if (!widths.length) widths.push(s.widths[0]);
  const files = {};
  for (const w of widths) {
    for (const [ext, opt] of Object.entries(FORMATS)) {
      const name = `${slot}-${w}.${ext}`;
      await sharp(src, { limitInputPixels: false }).extract({ left, top, width, height }).resize({ width: w }).toFormat(ext, opt).toFile(resolve(OUT, name));
      (files[ext] ||= []).push({ w, f: `img/${name}` });
    }
  }
  const ratio = aw / ah;
  out[slot] = { src: s.src, mtime, aspect: s.aspect, focus: s.focus, ratio, widths, files, w: widths[widths.length - 1], h: Math.round(widths[widths.length - 1] / ratio) };
  process.stderr.write(`${slot.padEnd(24)} ${widths.join('/')}\n`);
}
// remove exports of slots that no longer exist (old 3D renders, strips)
const known = new Set(Object.keys(cfg.slots));
for (const f of readdirSync(OUT)) {
  const m = /^(.*)-\d+\.(avif|webp)$/.exec(f); if (!m) continue;
  if (/^avatar-\d\d$/.test(m[1])) continue;
  if (!known.has(m[1])) unlinkSync(resolve(OUT, f));
}
writeFileSync(resolve(GEN, 'slots.json'), JSON.stringify(out, null, 1));
if (missing.length) process.stderr.write(`missing sources (slot left empty):\n  ${missing.join('\n  ')}\n`);
// copy avatars (already exported by scripts/img/export.mjs)
const AV = resolve(SITE, '../assets/generated/web');
if (existsSync(AV)) for (const f of readdirSync(AV)) if (/^avatar-\d\d-256\.(avif|webp)$/.test(f)) writeFileSync(resolve(OUT, f), readFileSync(resolve(AV, f)));
process.stderr.write('done\n');
