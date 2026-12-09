import { describe, it, expect } from 'vitest';
import { masuStems, verbGroup, cleanVerb } from '../src/utils/verbs.js';
import vocab from '../src/data/vocab.json' with { type: 'json' };
import vocabN4 from '../src/data/vocab-n4.json' with { type: 'json' };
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

const isVerb = w => /^to\s/i.test(String(w[2] || '')) && !String(w[1] || '').replace(/\s/g, '').endsWith('ます');

function allWordRows() {
  const rows = [];
  Object.values(vocab).flat().forEach(w => rows.push(w));
  Object.values(vocabN4).flat().forEach(w => rows.push(w));
  coursework.UNITS.forEach(u => (u.vocabSections || []).forEach(s => (s.words || []).forEach(w => {
    if (Array.isArray(w)) rows.push(w);
  })));
  return rows;
}

describe('masuStems', () => {
  const cases = [
    // [dictionary kanji, dictionary kana, kanji stem, kana stem]
    ['食べる', 'たべる', '食べ', 'たべ'],   // ichidan
    ['着る', 'きる', '着', 'き'],          // ichidan, same reading as 切る
    ['切る', 'きる', '切り', 'きり'],       // godan-ru: looks ichidan, is godan
    ['帰る', 'かえる', '帰り', 'かえり'],   // godan-ru
    ['変える', 'かえる', '変え', 'かえ'],   // ichidan, same reading as 帰る
    ['行く', 'いく', '行き', 'いき'],       // godan
    ['書く', 'かく', '書き', 'かき'],       // godan
    ['待つ', 'まつ', '待ち', 'まち'],       // godan, つ → ち
    ['割る', 'わる', '割り', 'わり'],       // godan
    ['割れる', 'われる', '割れ', 'われ'],   // ichidan
    ['来る', 'くる', '来', 'き'],          // irregular
    ['する', 'する', 'し', 'し'],          // suru
    ['失敗する', 'しっぱいする', '失敗し', 'しっぱいし'], // suru compound
  ];

  it.each(cases)('%s (%s)', (expr, reading, kanji, kana) => {
    expect(masuStems(expr, reading)).toEqual({ kanji, kana });
  });

  it('takes the first reading when a word lists alternatives', () => {
    expect(masuStems('行く', 'いく; ゆく')).toEqual({ kanji: '行き', kana: 'いき' });
  });

  it('returns a polite (ます) form unchanged apart from the ます ending', () => {
    expect(masuStems('食べます', 'たべます')).toEqual({ kanji: '食べ', kana: 'たべ' });
  });

  it('returns null for adjectives and for unknown verbs', () => {
    expect(masuStems('欲しい', 'ほしい')).toBeNull();
    expect(masuStems('謎る', 'なぞる')).toBeNull();
  });

  it('strips alternate readings and spacing', () => {
    expect(cleanVerb(' いく; ゆく ')).toBe('いく');
    expect(cleanVerb('ひと(つ)')).toBe('ひと');
  });
});

describe('verb-groups table', () => {
  it('classifies every dictionary verb in the app data', () => {
    const unclassified = allWordRows()
      .filter(isVerb)
      .filter(w => verbGroup(w[0], w[1]) === null)
      .map(w => `${w[0]} (${w[1]})`);
    expect(unclassified).toEqual([]);
  });

  it('gives every classified verb a stem (adjectives excepted)', () => {
    const noStem = allWordRows()
      .filter(isVerb)
      .filter(w => verbGroup(w[0], w[1]) !== 'adjective')
      .filter(w => masuStems(w[0], w[1]) === null)
      .map(w => `${w[0]} (${w[1]})`);
    expect(noStem).toEqual([]);
  });

  it('uses only known group names', () => {
    const groups = new Set(['ichidan', 'godan', 'suru', 'irregular', 'adjective']);
    const bad = allWordRows()
      .filter(isVerb)
      .map(w => verbGroup(w[0], w[1]))
      .filter(g => g !== null && !groups.has(g));
    expect(bad).toEqual([]);
  });
});
