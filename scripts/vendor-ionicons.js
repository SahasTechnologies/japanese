#!/usr/bin/env node
/**
 * vendor-ionicons.js
 * Copies the Ionicons runtime from node_modules into public/vendor/ionicons so
 * icons are served from this site (and precached by the service worker) instead
 * of unpkg.com. Only the SVGs whose names appear as string literals in src/ and
 * index.html are copied, so the offline cache stays small.
 *
 * Runs as part of `npm run dev` / `npm run build`. A missing package is a hard
 * error: the app must never silently ship without its icons.
 */

import { readdirSync, readFileSync, existsSync, mkdirSync, copyFileSync, rmSync, statSync } from 'fs';
import { join, dirname, extname, basename } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG_DIR = join(ROOT, 'node_modules/ionicons/dist/ionicons');
const OUT = join(ROOT, 'public/vendor/ionicons');
const SVG_SRC = join(PKG_DIR, 'svg');

/** every file under dir with the given extension */
function walk(dir, ext, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (extname(p) === ext) out.push(p);
  }
  return out;
}

if (!existsSync(SVG_SRC)) {
  console.error(`ionicons is not installed (missing ${SVG_SRC}). Run npm install.`);
  process.exit(1);
}

// 1. icon names the app references: kebab-case string literals that match an SVG
const sources = [...walk(join(ROOT, 'src'), '.js'), join(ROOT, 'index.html')];
const literal = /["'`]([a-z0-9]+(?:-[a-z0-9]+)*)["'`]/g;
const wanted = new Set();
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(literal)) {
    if (existsSync(join(SVG_SRC, `${m[1]}.svg`))) wanted.add(m[1]);
  }
}

// 2. fresh output directory each run, so removed icons don't linger
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'svg'), { recursive: true });

// 3. the loader: the top-level JS bundles/chunks the browser imports.
// The `*.system*` chunks and `ionicons.js` are the legacy (nomodule) build, and
// this app is ESM-only (`main.js` is type="module"), so a browser that needs
// them cannot run the app at all. Leaving them out keeps them out of the
// service worker's precache too.
const runtimeFiles = readdirSync(PKG_DIR)
  .filter(f => extname(f) === '.js')
  .filter(f => f !== 'ionicons.js' && !/\.system[.-]/.test(f));
for (const f of runtimeFiles) copyFileSync(join(PKG_DIR, f), join(OUT, basename(f)));

// 4. only the icons the app names
for (const name of wanted) copyFileSync(join(SVG_SRC, `${name}.svg`), join(OUT, 'svg', `${name}.svg`));

console.log(`Vendored Ionicons: ${runtimeFiles.length} runtime files, ${wanted.size} icons → public/vendor/ionicons`);