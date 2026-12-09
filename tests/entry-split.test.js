/**
 * Entry-chunk guard.
 *
 * The home screen is the only thing in the entry chunk: every other section, the
 * KanjiVG stroke data and the search tables are behind `import()` in
 * src/main.js, so they cost nothing until they're opened (measured by
 * `npm run bundle`). It is easy to undo that by accident — one static import in
 * the entry pulls a section, its data and everything it imports back into the
 * first download — so this walks the real static import graph from main.js and
 * fails if that happens.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = join(ROOT, 'src/main.js');

/** static (non-dynamic) import specifiers in a source file */
function staticSpecifiers(file) {
  const code = readFileSync(file, 'utf8');
  const specs = [];
  // `import x from '...'` / `import '...'` / `export ... from '...'` — but not
  // `import('...')`, which is the whole point of the split.
  for (const m of code.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?:[^'"()]*?\sfrom\s+)?['"]([^'"]+)['"]/g)) {
    specs.push(m[1]);
  }
  return specs;
}

/** resolve a specifier to a file on disk, ignoring bare package specifiers */
function resolveSpecifier(spec, fromFile) {
  if (!spec.startsWith('.')) return null;
  const target = resolve(dirname(fromFile), spec.split('?')[0]);
  return existsSync(target) ? target : null;
}

/** every file reachable from the entry without a dynamic import */
function staticClosure(entryFile) {
  const seen = new Set();
  const queue = [entryFile];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of staticSpecifiers(file)) {
      const next = resolveSpecifier(spec, file);
      if (next) queue.push(next);
    }
  }
  return seen;
}

const reachable = staticClosure(ENTRY);
const rel = f => f.slice(ROOT.length + 1).replace(/\\/g, '/');

describe('entry chunk', () => {
  it('statically reaches only the home screen, never another section', () => {
    const sections = [...reachable].map(rel).filter(p => p.startsWith('src/sections/'));
    expect(sections.sort()).toEqual(['src/sections/home.js']);
  });

  it('keeps detailed coursework unit JSON out of the entry graph', () => {
    const dataFiles = [...reachable].map(rel).filter(p => p.startsWith('src/data/coursework/'));
    expect(dataFiles).toEqual([]);
    expect([...reachable].map(rel)).not.toContain('src/data/coursework.json');
  });

  it('does not pull the KanjiVG stroke data or the search tables into the entry', () => {
    const data = [...reachable].map(rel).filter(p => p.startsWith('src/data/'));
    expect(data).not.toContain('src/data/kanjivg-strokes.json');
    expect(data).not.toContain('src/data/vocab.json');
    expect(data).not.toContain('src/data/reading.json');
    expect(data).not.toContain('src/data/listening.json');
    expect([...reachable].map(rel)).not.toContain('src/utils/searchIndex.js');
  });

  it('excludes detailed unit chunks from the install precache and caches them on demand', () => {
    const viteConfig = readFileSync(join(ROOT, 'vite.config.js'), 'utf8');
    expect(viteConfig).toMatch(/globIgnores:\s*\[[^\]]*unit-\*\.js/);
    expect(viteConfig).toMatch(/urlPattern:\s*\(\{ url \}\)\s*=>\s*\/.*unit-\\d\+.*\\.js/);
    expect(viteConfig).toMatch(/cacheName:\s*'coursework-units'/);
  });

  it('routes every section through a dynamic import', () => {
    const code = readFileSync(ENTRY, 'utf8');
    const sections = readdirSync(join(ROOT, 'src/sections')).filter(f => f.endsWith('.js'));
    const lazilyImported = new Set(
      [...code.matchAll(/import\('\.\/sections\/([^']+)'\)/g)].map(m => basename(m[1])),
    );
    // every section except home (which the entry imports directly) is routable
    const notRouted = sections.filter(f => f !== 'home.js' && !lazilyImported.has(f));
    expect(notRouted).toEqual([]);
  });
});
