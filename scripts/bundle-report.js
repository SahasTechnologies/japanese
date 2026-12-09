#!/usr/bin/env node
/**
 * bundle-report.js
 *
 * Reports what the browser has to download before the home screen can paint,
 * by walking the built chunks' static import graph from the entry in
 * dist/index.html. Lazy chunks (one per section, plus the KanjiVG stroke data
 * and the search tables) are listed separately: they cost nothing until the
 * section is opened.
 *
 * Run after `npm run build`:
 *   node scripts/bundle-report.js
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'fs';
import { gzipSync } from 'zlib';
import { join, dirname, basename } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const ASSETS = join(DIST, 'assets');

if (!existsSync(ASSETS)) {
  console.error('No dist/ build found — run `npm run build` first.');
  process.exit(1);
}

const read = p => readFileSync(p, 'utf8');
const bytes = p => statSync(p).size;
const gz = p => gzipSync(readFileSync(p)).length;
const kb = n => `${(n / 1024).toFixed(1)} kB`;

const html = read(join(DIST, 'index.html'));
const assetRefs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
const entryRef = assetRefs.find(r => r.endsWith('.js'));
const cssRefs = assetRefs.filter(r => r.endsWith('.css'));

if (!entryRef) {
  console.error('Could not find the entry chunk in dist/index.html');
  process.exit(1);
}

/** static imports of a chunk, resolved to files in dist/assets */
function staticImports(file) {
  const code = read(join(ASSETS, basename(file)));
  const out = [];
  for (const m of code.matchAll(/(?:from|import)\s*["'`](\.\/[^"'`]+\.js)["'`]/g)) {
    out.push(join(ASSETS, m[1].replace('./', '')));
  }
  return out;
}

/** every chunk the browser must fetch before the entry can run */
function closure(entryFile) {
  const seen = new Set();
  const queue = [entryFile];
  while (queue.length) {
    const f = queue.pop();
    if (seen.has(f) || !existsSync(f)) continue;
    seen.add(f);
    queue.push(...staticImports(f));
  }
  return seen;
}

const eager = [...closure(join(ASSETS, basename(entryRef)))];
const eagerBytes = eager.reduce((n, f) => n + bytes(f), 0) + cssRefs.reduce((n, r) => n + bytes(join(DIST, r)), 0);
const eagerGz = eager.reduce((n, f) => n + gz(f), 0) + cssRefs.reduce((n, r) => n + gz(join(DIST, r)), 0);

const allChunks = readdirSync(ASSETS).filter(f => f.endsWith('.js'));
const lazy = allChunks
  .filter(f => !eager.includes(join(ASSETS, f)))
  .map(f => ({ name: f, bytes: bytes(join(ASSETS, f)), gz: gz(join(ASSETS, f)) }))
  .sort((a, b) => b.bytes - a.bytes);

console.log(`entry            ${entryRef}  ${kb(bytes(join(DIST, entryRef)))} (${kb(gz(join(DIST, entryRef)))} gzip)`);
for (const r of cssRefs) console.log(`stylesheet       ${r}  ${kb(bytes(join(DIST, r)))} (${kb(gz(join(DIST, r)))} gzip)`);
for (const f of eager) {
  if (join(DIST, entryRef) === f) continue;
  console.log(`  eager chunk    ${basename(f)}  ${kb(bytes(f))}`);
}
console.log('');
console.log(`HOME first load  ${eager.length + cssRefs.length} files  ${kb(eagerBytes)} (${kb(eagerGz)} gzip)`);
console.log(`lazy chunks      ${lazy.length} files  ${kb(lazy.reduce((n, c) => n + c.bytes, 0))} total`);
for (const c of lazy.slice(0, 12)) console.log(`  ${String(c.bytes).padStart(7)}  ${String(c.gz).padStart(7)} gzip  ${c.name}`);

// the point of the split: the stroke data must not be on the home critical path
const strokeChunk = allChunks.find(f => f.startsWith('kanjivg-strokes-'));
if (!strokeChunk) {
  console.error('\n! no kanjivg-strokes chunk found — did the split regress?');
  process.exit(1);
}
const onCriticalPath = eager.some(f => basename(f) === strokeChunk);
console.log(`\nKanjiVG stroke data: ${strokeChunk} ${kb(bytes(join(ASSETS, strokeChunk)))} — ${onCriticalPath ? 'ON the home critical path (regression!)' : 'lazy, off the home critical path'}`);
