/**
 * Search index.
 *
 * The search box scans both kanji tables, both vocab tables and both grammar
 * tables. Importing them in main.js meant every visitor downloaded ~130 KB of
 * JSON before the home screen could paint, so they live here instead and this
 * module is loaded on the first keystroke. Results carry the route they open
 * (`to`), which keeps the router and the rendering in main.js.
 *
 * The tables are the same modules the sections import, so the bundler shares
 * one copy per page rather than duplicating them per chunk.
 */
import kanjiData from '../data/kanji.json' with { type: 'json' };
import kanjiData4 from '../data/kanji-n4.json' with { type: 'json' };
import VOCAB from '../data/vocab.json' with { type: 'json' };
import VOCAB4 from '../data/vocab-n4.json' with { type: 'json' };
import grammar from '../data/grammar.json' with { type: 'json' };
import grammar4 from '../data/grammar-n4.json' with { type: 'json' };

// the JSON's inferred type is (string | string[][])[]; see src/types/data.d.ts
const KANJI = /** @type {import('../types/data').KanjiRow[]} */ (/** @type {unknown} */ (kanjiData.KANJI));
const KANJI4 = /** @type {import('../types/data').KanjiRow[]} */ (/** @type {unknown} */ (kanjiData4.KANJI));
const ALLVOCAB = Object.values(VOCAB).flat();
const ALLVOCAB4 = Object.values(VOCAB4).flat();
const { GRAMMAR } = grammar;
const { GRAMMAR: GRAMMAR4 } = grammar4;

/**
 * Every entry matching `q`, in the order the UI shows them:
 * kanji (N5 then N4), vocab (N5 then N4), grammar (N5 then N4).
 * @param {string} q - already lower-cased and trimmed by the caller
 * @returns {Array<{type: string, title: string, meta: string, to: string}>}
 */
export function searchRecords(q) {
  const hits = [];

  KANJI.forEach(k => {
    const hay = (k[0] + ' ' + (k[1] || '') + ' ' + (k[2] || '') + ' ' + k[3]).toLowerCase();
    if (hay.includes(q) || k[0].includes(q)) {
      hits.push({ type: 'Kanji · N5', title: k[0] + ', ' + k[3], meta: `ON ${k[1] || '–'} · KUN ${k[2] || '–'}`, to: 'kanji' });
    }
  });

  KANJI4.forEach(k => {
    const hay = (k[0] + ' ' + (k[1] || '') + ' ' + (k[2] || '') + ' ' + k[3]).toLowerCase();
    if (hay.includes(q) || k[0].includes(q)) {
      hits.push({ type: 'Kanji · N4', title: k[0] + ', ' + k[3], meta: `ON ${k[1] || '–'} · KUN ${k[2] || '–'}`, to: 'kanji4' });
    }
  });

  ALLVOCAB.forEach(w => {
    const hay = (w[0] + ' ' + w[1] + ' ' + w[2]).toLowerCase();
    if (hay.includes(q)) {
      hits.push({ type: 'Vocab · N5', title: w[0] + '（' + w[1] + '）', meta: w[2], to: 'vocab' });
    }
  });

  ALLVOCAB4.forEach(w => {
    const hay = (w[0] + ' ' + w[1] + ' ' + w[2]).toLowerCase();
    if (hay.includes(q)) {
      hits.push({ type: 'Vocab · N4', title: w[0] + '（' + w[1] + '）', meta: w[2], to: 'vocab4' });
    }
  });

  GRAMMAR.forEach(g => {
    const hay = (g.t + ' ' + g.p + ' ' + g.e).toLowerCase();
    if (hay.includes(q)) {
      hits.push({ type: 'Grammar · N5', title: g.t, meta: g.p, to: 'grammar' });
    }
  });

  GRAMMAR4.forEach(g => {
    const hay = (g.t + ' ' + g.p + ' ' + g.e).toLowerCase();
    if (hay.includes(q)) {
      hits.push({ type: 'Grammar · N4', title: g.t, meta: g.p, to: 'grammar4' });
    }
  });

  return hits;
}
