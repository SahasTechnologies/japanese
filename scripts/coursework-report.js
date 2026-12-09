#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const assets = join(dist, 'assets');
if (!existsSync(assets)) {
  console.error('No dist/ build found — run `npm run build` first.');
  process.exit(1);
}
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
const entry = refs.find(ref => ref.endsWith('.js'));
const css = refs.filter(ref => ref.endsWith('.css'));
if (!entry) {
  console.error('Could not find the entry chunk in dist/index.html');
  process.exit(1);
}
const unitChunks = readdirSync(assets)
  .filter(file => /^unit-\d+-.*\.js$/.test(file))
  .map(file => {
    const path = join(assets, file);
    const content = readFileSync(path);
    return { file, bytes: content.length, gzip: gzipSync(content).length };
  })
  .sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));
const eagerBytes = statSync(join(dist, entry)).size + css.reduce((sum, ref) => sum + statSync(join(dist, ref)).size, 0);
const eagerGzip = gzipSync(readFileSync(join(dist, entry))).length + css.reduce((sum, ref) => sum + gzipSync(readFileSync(join(dist, ref))).length, 0);
console.log(`Home entry + CSS: ${eagerBytes} bytes (${eagerGzip} gzip)`);
console.log('Coursework unit chunks (loaded only when opened):');
unitChunks.forEach(chunk => console.log(`  ${chunk.file}: ${chunk.bytes} bytes (${chunk.gzip} gzip)`));
if (unitChunks.length !== 12) {
  console.error(`Expected 12 per-unit chunks, found ${unitChunks.length}.`);
  process.exit(1);
}
