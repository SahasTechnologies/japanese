/**
 * Shapes of the hand-maintained JSON under src/data, for the places where
 * TypeScript's inference of a JSON literal is too loose to be useful.
 *
 * The clearest case is the kanji tables: a heterogeneous array of arrays
 * infers as `(string | string[][])[]`, so every `k[2].split(...)` turns into an
 * error and a genuine mistake in the same expression would be buried in the
 * noise. Annotating the imported table with the shape below keeps those checks
 * meaningful. `tests/data.test.js` guards the same shapes from the data side.
 */

/** One row of KANJI in kanji.json / kanji-n4.json. */
export type KanjiRow = [
  /** the glyph itself */ glyph: string,
  /** on-yomi, 、-separated */ on: string,
  /** kun-yomi, 、-separated with okurigana in parens */ kun: string,
  /** English meaning */ meaning: string,
  /** the glyph's parts for the "build it up" display */ parts: string,
  /** example sentences: [expression, reading, English] */ sentences: [string, string, string][],
];

/** One vocabulary table row: expression, reading, meaning. */
export type VocabRow = [string, string, string];

/** A multiple-choice question in the reading / listening / grammar data. */
export type QuestionRow = { q: string; o: string[]; a: number };
