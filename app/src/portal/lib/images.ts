// Resolve the image paths used by the seed ('/renders/x.png', '@assets/x.png')
// to URLs Vite can serve in dev and build. Falls back to a branded SVG placeholder.

// Publish only curated web renditions, never the local QA renders or full-size originals.
const assetFiles = import.meta.glob<string>([
  '../../../../assets/generated/web/*-1920.webp',
  '../../../../assets/generated/web/avatar-*-256.webp',
], { eager: true, query: '?url', import: 'default' });

function indexByName(mods: Record<string, string>, prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(mods)) {
    const idx = path.indexOf(prefix);
    if (idx >= 0) out[path.slice(idx + prefix.length)] = url;
  }
  return out;
}

const RENDERS: Record<string, string> = {};
/** Files copied into app/public/renders (served by Vite at /renders/<name>). */
const PUBLIC_RENDERS = new Set([
  'hero-day.jpg', 'hero-night.jpg', 'aerial-site.jpg', 'interior-lobby.jpg', 'interior-restaurant.jpg', 'interior-coffee.jpg', 'interior-gym.jpg', 'interior-pool.jpg',
  'interior-suite.jpg', 'interior-retail.jpg', 'interior-conference.jpg', 'pool-deck.jpg', 'retail-front.jpg', 'sky-garden.jpg', 'arrival-drive.jpg', 'rooftop-planting.jpg',
]);
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
const RENDERS_B1: Record<string, string> = {};
const ASSETS = Object.fromEntries(Object.entries(indexByName(assetFiles, '/assets/generated/web/'))
  .map(([name, url]) => [name.replace(/-\d+\.webp$/, '.png'), url]));

function placeholder(label: string, hue = 185): string {
  const safe = label.replace(/[<>&'"]/g, '').slice(0, 40);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},32%,22%)"/><stop offset="1" stop-color="hsl(${hue + 20},28%,38%)"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><g opacity="0.25" stroke="#fff" stroke-width="2" fill="none"><path d="M0 560 Q300 500 600 560 T1200 560"/><path d="M0 620 Q300 560 600 620 T1200 620"/><path d="M0 680 Q300 620 600 680 T1200 680"/></g><g fill="#fff" opacity="0.9"><rect x="420" y="220" width="120" height="300" rx="6"/><rect x="560" y="160" width="140" height="360" rx="6"/><rect x="720" y="260" width="100" height="260" rx="6"/></g><text x="600" y="740" font-family="Manrope, DM Sans, sans-serif" font-size="30" fill="#fff" text-anchor="middle" opacity="0.85">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Resolve a seed image path. `label` feeds the placeholder when the file is missing. */
export function resolveImage(src: string | undefined, label = 'Lakeside Pavilion'): string {
  if (!src) return placeholder(label);
  if (src.startsWith('data:') || src.startsWith('http') || src.startsWith('blob:')) return src;
  if (src.startsWith('@assets/')) {
    const name = src.slice('@assets/'.length);
    return ASSETS[name] ?? placeholder(label, 160);
  }
  if (src.startsWith('/renders/B1/')) {
    const name = src.slice('/renders/B1/'.length);
    return RENDERS_B1[name] ?? placeholder(label, 200);
  }
  if (src.startsWith('/renders/')) {
    const name = src.slice('/renders/'.length);
    if (PUBLIC_RENDERS.has(name)) return `${BASE}/renders/${name}`;
    return RENDERS[name] ?? placeholder(label, 190);
  }
  return src;
}

/** True when the path maps to a real file (used to drop broken gallery slides). */
export function hasImage(src: string | undefined): boolean {
  if (!src) return false;
  if (src.startsWith('@assets/')) return src.slice('@assets/'.length) in ASSETS;
  if (src.startsWith('/renders/B1/')) return src.slice('/renders/B1/'.length) in RENDERS_B1;
  if (src.startsWith('/renders/')) {
    const name = src.slice('/renders/'.length);
    return PUBLIC_RENDERS.has(name) || name in RENDERS;
  }
  return true;
}

/** Static map placeholder for the listing location tab. */
export function mapImage(): string {
  return ASSETS['topo-map.png'] ?? placeholder('Purbachal New Town', 150);
}

/** Gallery images for a property: real ones first, placeholder if none. */
export function galleryFor(images: string[], label: string): string[] {
  const real = images.filter(hasImage).map((s) => resolveImage(s, label));
  return real.length ? real : [placeholder(label)];
}
