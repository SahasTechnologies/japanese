/**
 * Icon integrity.
 *
 * Ionicons is loaded from this site, not from a CDN: the loader fetches
 * `svg/<name>.svg` next to itself at runtime (see `o=t=>e().get(t)||n(\`svg/${t}.svg\`)`
 * in the package's icon registry), so every icon the app can render has to be
 * vendored by `scripts/vendor-ionicons.js` or it silently renders nothing.
 * These tests pin that down:
 *
 *   1. every `<ion-icon name="…">` in the source names a real Ionicons icon
 *      (catches a typo that would otherwise be invisible)
 *   2. the build step vendors every name the app can reach, plus the runtime
 *      chunks the loader needs
 *   3. index.html points at the vendored loader instead of a CDN, and ships no
 *      legacy (nomodule) icon bundle
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG_DIR = join(ROOT, 'node_modules/ionicons/dist/ionicons');
const PKG_SVG = join(PKG_DIR, 'svg');
const VENDOR = join(ROOT, 'public/vendor/ionicons');

function walk(dir, ext, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (extname(p) === ext) out.push(p);
  }
  return out;
}

/** every source file the icon names can hide in */
const sources = [...walk(join(ROOT, 'src'), '.js'), join(ROOT, 'index.html')].map(path => ({
  path,
  text: readFileSync(path, 'utf8'),
}));

/** does the Ionicons package ship this icon? */
const packaged = name => existsSync(join(PKG_SVG, `${name}.svg`));

/** icon names written inline: <ion-icon name="checkmark-circle" /> */
const staticNames = new Set();
/** icon names chosen at runtime: tables (`icon: '…'`) and inline ternaries */
const dynamicNames = new Set();
const typoNames = [];

for (const { path, text } of sources) {
  for (const m of text.matchAll(/<ion-icon name="([^"$]+)"/g)) {
    if (!packaged(m[1])) typoNames.push(`${basename(path)}: ${m[1]}`);
    else staticNames.add(m[1]);
  }
  // icon fields in the data tables that feed `<ion-icon name="${...}">`
  for (const m of text.matchAll(/icon:\s*["']([a-z0-9-]+)["']/g)) {
    if (packaged(m[1])) dynamicNames.add(m[1]);
  }
  // literals inside a dynamic name expression
  for (const m of text.matchAll(/<ion-icon name="\$\{([^}]*)\}"/g)) {
    for (const q of m[1].matchAll(/["']([a-z0-9-]+)["']/g)) {
      if (packaged(q[1])) dynamicNames.add(q[1]);
    }
  }
}

describe('ionicons', () => {
  it('resolves every icon name in the source', () => {
    expect(typoNames).toEqual([]);
    expect(staticNames.size).toBeGreaterThan(20);
  });

  it('vendors the runtime chunks and every reachable icon', () => {
    // run the real build step, so the test fails if vendoring breaks
    execFileSync(process.execPath, [join(ROOT, 'scripts/vendor-ionicons.js')], {
      cwd: ROOT,
      stdio: 'pipe',
    });

    expect(existsSync(join(VENDOR, 'ionicons.esm.js'))).toBe(true);
    expect(existsSync(join(VENDOR, 'index.esm.js'))).toBe(true);
    expect(readdirSync(VENDOR).filter(f => /^p-.*\.js$/.test(f)).length).toBeGreaterThan(0);

    const vendored = new Set(readdirSync(join(VENDOR, 'svg')).map(f => basename(f, '.svg')));
    const missing = [...staticNames, ...dynamicNames].filter(n => !vendored.has(n));
    expect(missing).toEqual([]);

    // and nothing stale: every vendored icon is still named somewhere in src
    const documented = new Set([...staticNames, ...dynamicNames]);
    for (const { text } of sources) {
      for (const m of text.matchAll(/["'`]([a-z0-9]+(?:-[a-z0-9]+)*)["'`]/g)) {
        if (packaged(m[1])) documented.add(m[1]);
      }
    }
    expect([...vendored].filter(n => !documented.has(n))).toEqual([]);
  });

  it('loads the loader from this site, never from a CDN', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('/vendor/ionicons/ionicons.esm.js');
    expect(html).not.toMatch(/unpkg\.com|cdn\.jsdelivr\.net\/npm\/ionicons/);
    // the app itself is ESM-only, so a legacy icon bundle would be dead weight
    expect(html).not.toMatch(/<script[^>]*nomodule[^>]*ionicons/);
    const vendorFiles = existsSync(VENDOR) ? readdirSync(VENDOR) : [];
    expect(vendorFiles.filter(f => f === 'ionicons.js' || /\.system[.-]/.test(f))).toEqual([]);
  });
});
