import { describe, it, expect } from 'vitest';
import { generateUnitSentences, buildUnitSentenceBank } from '../src/utils/sentenceBank.js';
import courseworkIndex from '../src/data/coursework-index.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COURSEWORK_DIR = join(fileURLToPath(new URL('../src/data/coursework/', import.meta.url)));

const coursework = {
  UNITS: courseworkIndex.UNITS.map(unit => ({
    ...unit,
    ...(unit.hasContent ? JSON.parse(readFileSync(join(COURSEWORK_DIR, `unit-${unit.id}.json`), 'utf8')) : {}),
  })),
};

// Sample every form: random selection must not be able to hide a conjugation.
const WIDE = { perWord: 60, maxTotal: 2000 };

function unitWith(words) {
  return { id: 0, title: 'fixture', kanji: [], qaSections: [], vocabSections: [{ words }] };
}

// generated sentences keep kanji in `jp` when the word has kanji
const jpOf = list => list.map(s => s.jp);

describe('generateUnitSentences', () => {
  it('conjugates ichidan, godan, and irregular verbs to the right ます stem', () => {
    const jp = jpOf(generateUnitSentences(unitWith([
      ['食べる', 'たべる', 'to eat'],
      ['行く', 'いく', 'to go'],
      ['切る', 'きる', 'to cut'],
      ['来る', 'くる', 'to come'],
    ]), WIDE));
    expect(jp.some(s => s.includes('食べます'))).toBe(true);
    expect(jp.some(s => s.includes('行きます'))).toBe(true);
    expect(jp.some(s => s.includes('切ります'))).toBe(true); // godan, despite the る ending
    expect(jp.some(s => s.includes('来ます'))).toBe(true);
  });

  it('never builds a broken ます form from a godan-ru verb', () => {
    const jp = jpOf(generateUnitSentences(unitWith([['切る', 'きる', 'to cut']]), WIDE));
    expect(jp.some(s => s.includes('切ります'))).toBe(true);
    expect(jp.filter(s => s.includes('切きます') || s.includes('切ます'))).toEqual([]);
  });

  it('conjugates suru compounds with し', () => {
    const jp = jpOf(generateUnitSentences(unitWith([['失敗する', 'しっぱいする', 'to fail']]), WIDE));
    expect(jp.some(s => s.includes('失敗します'))).toBe(true);
  });

  it('does not conjugate adjectives into verb forms', () => {
    const jp = jpOf(generateUnitSentences(unitWith([['欲しい', 'ほしい', 'to want; wanted']]), WIDE));
    expect(jp.filter(s => s.includes('欲しいます') || s.includes('欲しくます'))).toEqual([]);
  });

  it('returns deduplicated { en, jp } items', () => {
    const out = generateUnitSentences(unitWith([['食べる', 'たべる', 'to eat']]), WIDE);
    expect(out.length).toBeGreaterThan(0);
    out.forEach(s => {
      expect(typeof s.en).toBe('string');
      expect(typeof s.jp).toBe('string');
    });
    expect(new Set(out.map(s => s.en)).size).toBe(out.length);
  });
});

describe('real unit sentence banks', () => {
  it('never produce a broken ます form in generated sentences', () => {
    // a ます stem always ends in an i-row kana (or り/し); a u-row kana or る right
    // before ます means the conjugation was not applied
    const bad = /[うくすつぬぶむぐる]ます/;
    coursework.UNITS.forEach(u => {
      const broken = generateUnitSentences(u, WIDE).filter(s => bad.test(s.jp));
      expect(broken.map(s => `${u.id}: ${s.jp}`)).toEqual([]);
    });
  });

  it('build a bank of at least the target size for every unit', () => {
    coursework.UNITS.forEach(u => {
      const bank = buildUnitSentenceBank(u, { target: 40 });
      expect(bank.length).toBeGreaterThanOrEqual(40);
    });
  });
});
