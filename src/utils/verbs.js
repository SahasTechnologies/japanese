/**
 * Verb conjugation helpers.
 *
 * Every dictionary verb in the app's data has an explicit group in
 * src/data/verb-groups.json (ichidan / godan / suru / irregular / adjective).
 * The group decides how the ます-stem is formed, so 切る (godan) and 着る
 * (ichidan) are handled correctly even though both end in る.
 */
import verbGroups from '../data/verb-groups.json' with { type: 'json' };

/** i-row ending for each u-row ending (godan ます-stem) */
const I_ROW = { う: 'い', く: 'き', ぐ: 'ぎ', す: 'し', つ: 'ち', ぬ: 'に', ぶ: 'び', む: 'み', る: 'り' };

/** Strip spacing and alternate readings: 'いく; ゆく' → 'いく', 'ひと(つ)' → 'ひと'. */
export function cleanVerb(s) {
  return String(s || '')
    .split(/[;；／/]/)[0]
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, '');
}

/** Conjugation group of a verb ('ichidan' | 'godan' | 'suru' | 'irregular' | 'adjective'), or null. */
export function verbGroup(expr, reading) {
  const e = cleanVerb(expr);
  const r = cleanVerb(reading);
  return verbGroups[e] || verbGroups[r] || null;
}

/**
 * ます-stems of a verb as { kana, kanji }, e.g. 食べる → { kana: 'たべ', kanji: '食べ' }.
 * Accepts dictionary or polite (ます) forms. Returns null for unknown words and
 * for non-verbs such as 欲しい.
 */
export function masuStems(expr, reading) {
  const e = cleanVerb(expr);
  const r = cleanVerb(reading) || e;
  if (!r) return null;

  if (r.endsWith('ます')) {
    const kana = r.slice(0, -2);
    return { kana, kanji: e.endsWith('ます') ? e.slice(0, -2) : kana };
  }

  const group = verbGroup(expr, reading);
  const ek = e || r;
  switch (group) {
    case 'ichidan':
      return { kana: r.slice(0, -1), kanji: ek.slice(0, -1) };
    case 'godan': {
      const i = I_ROW[r.slice(-1)];
      if (!i) return null;
      return { kana: r.slice(0, -1) + i, kanji: ek.slice(0, -1) + i };
    }
    case 'suru':
      return { kana: r.slice(0, -2) + 'し', kanji: ek.slice(0, -2) + 'し' };
    case 'irregular':
      // 来る → 来, く(る) → き
      return { kana: 'き', kanji: ek.endsWith('来る') ? '来' : 'き' };
    default:
      return null;
  }
}
