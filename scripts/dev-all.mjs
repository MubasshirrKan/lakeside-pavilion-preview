#!/usr/bin/env node
// Start every local dev process that exists in this checkout:
//   server  -> node server/index.mjs            (127.0.0.1:8787)
//   app     -> npm --prefix app run dev         (127.0.0.1:5173)
//   site    -> npm --prefix site run dev        (127.0.0.1:5174)  (skipped until site/ exists)
//   viewer  -> node scripts/serve.mjs --no-open (127.0.0.1:4173) when dist/index.html exists,
//              otherwise `npm run dev` (Vite dev server on the same port)
// Folders without a package.json are skipped so `npm run dev:all` keeps working
// while parts of the platform are still being built.
//
//   npm run dev:all                 # everything
//   node scripts/dev-all.mjs server app   # any subset by name
//   VIEWER_MODE=dev npm run dev:all  # force the Vite dev server for the viewer even when dist/ exists
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import concurrently from 'concurrently';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const has = (...p) => existsSync(path.join(root, ...p));

const candidates = [
  { name: 'server', command: 'node server/index.mjs', prefixColor: 'magenta', when: has('server', 'index.mjs') },
  { name: 'app', command: 'npm --prefix app run dev', prefixColor: 'cyan', when: has('app', 'package.json') },
  { name: 'site', command: 'npm --prefix site run dev', prefixColor: 'green', when: has('site', 'package.json') }, // site/package.json pins --port 5174 --strictPort
  { name: 'viewer', command: viewerCommand(), prefixColor: 'yellow', when: has('vite.config.js') },
];

/** Built viewer (dist/) is served statically — no Vite needed; fall back to the dev server otherwise. */
function viewerCommand() {
  const useDist = process.env.VIEWER_MODE !== 'dev' && has('dist', 'index.html') && has('scripts', 'serve.mjs');
  return useDist ? 'node scripts/serve.mjs --no-open' : 'npm run dev';
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const commands = candidates.filter((c) => c.when && (only.length === 0 || only.includes(c.name)));
const skipped = candidates.filter((c) => !c.when).map((c) => c.name);

if (commands.length === 0) {
  console.error('dev-all: nothing to start');
  process.exit(1);
}
console.log(`dev-all: starting ${commands.map((c) => c.name).join(', ')}${skipped.length ? `  (skipped: ${skipped.join(', ')})` : ''}`);
console.log('dev-all: landing http://127.0.0.1:5174 · platform http://127.0.0.1:5173 · admin http://127.0.0.1:5173/admin · 3D viewer http://127.0.0.1:4173 · API http://127.0.0.1:8787/api/health');

const { result } = concurrently(
  commands.map(({ name, command, prefixColor }) => ({ name, command, prefixColor, cwd: root })),
  // No killOthers: if one process fails (e.g. a port already in use because that
  // dev server is running elsewhere) the others keep going.
  { prefix: 'name', restartTries: 0, handleInput: true },
);
result.then(
  () => process.exit(0),
  () => process.exit(1),
);
