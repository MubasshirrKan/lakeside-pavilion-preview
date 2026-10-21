// One static deployment: landing /, portal /app/, public-safe viewer /viewer/.
// Uses checked-in, optimized image exports; never needs original images or API keys.
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile, stat } from 'node:fs/promises';
import { resolve, join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, '.preview-dist');
const temporary = await mkdtemp(join(tmpdir(), 'lakeside-preview-build-'));
const env = { ...process.env, LP_PREVIEW: '1', VITE_PREVIEW_ONLY: '1', VITE_PLATFORM_URL: '/app', VITE_VIEWER_URL: '/viewer', VITE_SITE_URL: '/', VITE_API_URL: '' };
function run(cwd, args) {
  const result = spawnSync('npm', args, { cwd, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw result.error || new Error(`npm ${args.join(' ')} failed (${result.status})`);
}
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name)))).flat();
}

try {
  // Fail loudly if optimized landing exports are missing, rather than publishing empty image slots.
  const slots = JSON.parse(await readFile(join(root, 'site/src/generated/slots.json'), 'utf8'));
  const configured = JSON.parse(await readFile(join(root, 'site/image-slots.json'), 'utf8')).slots;
  const registry = await readFile(join(root, 'app/src/portal/lib/images.ts'), 'utf8');
  const publicRenders = registry.match(/const PUBLIC_RENDERS = new Set\(\[([\s\S]*?)\]\)/)?.[1];
  if (!publicRenders) throw new Error('Portal public-image registry is missing');
  for (const match of publicRenders.matchAll(/'([^']+)'/g)) await stat(join(root, 'app/public/renders', match[1]));
  for (const name of Object.keys(configured)) {
    if (!slots[name]) throw new Error(`Missing image slot: ${name}`);
    for (const format of ['avif', 'webp']) {
      if (!slots[name].files[format]?.length) throw new Error(`Missing ${format} exports for ${name}`);
      for (const image of slots[name].files[format]) await stat(join(root, 'site/public', image.f));
    }
  }
  run(join(root, 'site'), ['exec', '--', 'vite', 'build', '--outDir', join(temporary, 'site')]);
  run(join(root, 'app'), ['run', 'build', '--', '--base=/app/', '--outDir', join(temporary, 'app')]);
  run(root, ['run', 'build', '--', '--base=/viewer/', '--outDir', join(temporary, 'viewer')]);

  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(join(temporary, 'site'), output, { recursive: true });
  await cp(join(temporary, 'app'), join(output, 'app'), { recursive: true });
  await cp(join(temporary, 'viewer'), join(output, 'viewer'), { recursive: true });
  // The existing 3D runtime and seeded document images use root-relative asset URLs.
  await cp(join(root, 'public'), output, { recursive: true, filter: source => !source.split(/[\\/]/).some(part => part === 'human-local' || part.startsWith('human-')) && basename(source) !== 'limestone-4k.png' && basename(source) !== '.DS_Store' });
  await cp(join(root, 'app/public/uploads'), join(output, 'uploads'), { recursive: true });
  await writeFile(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  // HTML fallbacks must work even before JavaScript rewrites landing links.
  const index = join(output, 'index.html');
  await writeFile(index, (await readFile(index, 'utf8')).replaceAll('http://127.0.0.1:5173', '/app').replaceAll('http://127.0.0.1:4173', '/viewer'));
  const files = await walk(output);
  if (files.some(f => /(?:human-local|\/human-|\/\.env|\/server\/data\/)/.test(f))) throw new Error('Private content found in preview output');
  const total = (await Promise.all(files.map(f => stat(f)))).reduce((n, s) => n + s.size, 0);
  console.log(`\nClient preview ready: ${files.length} files, ${(total / 1e6).toFixed(1)} MB. No API keys or server required.`);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
