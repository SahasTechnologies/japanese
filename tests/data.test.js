import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import vocab from '../src/data/vocab.json' with { type: 'json' };
import vocabN4 from '../src/data/vocab-n4.json' with { type: 'json' };
import courseworkIndex from '../src/data/coursework-index.json' with { type: 'json' };
import kanjiData from '../src/data/kanji.json' with { type: 'json' };
import verbGroups from '../src/data/verb-groups.json' with { type: 'json' };

const DATA_DIR = join(fileURLToPath(new URL('../src/data/', import.meta.url)));
const COURSEWORK_DIR = join(DATA_DIR, 'coursework');
const KANJI_GLYPHS = new Set(kanjiData.KANJI.map(k => k[0]));

describe('vocabulary data', () => {
  it.each([['vocab', vocab], ['vocab-n4', vocabN4]])('%s rows are [expr, reading, meaning] strings', (_name, data) => {
    const bad = [];
    Object.entries(data).forEach(([section, rows]) => {
      rows.forEach((row, i) => {
        const ok = Array.isArray(row) && row.length >= 3 && row.slice(0, 3).every(v => typeof v === 'string' && v.trim());
        if (!ok) bad.push(`${section}[${i}]`);
      });
    });
    expect(bad).toEqual([]);
  });

  it('verb-groups only lists words in the vocabulary', () => {
    const vocabWords = new Set();
    [vocab, vocabN4].forEach(data => Object.values(data).flat().forEach(([expr, reading]) => {
      vocabWords.add(expr.replace(/\s+/g, ''));
      vocabWords.add(reading.replace(/\s+/g, ''));
    }));
    const orphans = Object.keys(verbGroups).filter(k => !vocabWords.has(k));
    // the table may also hold coursework verbs; report only if it is not in any data at all
    const courseworkWords = new Set();
    loadCourseworkUnits().forEach(u => (u.vocabSections || []).forEach(s => (s.words || []).forEach(([e, r]) => {
      courseworkWords.add(e.replace(/\s+/g, ''));
      courseworkWords.add(r.replace(/\s+/g, ''));
    })));
    expect(orphans.filter(k => !courseworkWords.has(k))).toEqual([]);
  });
});

function loadCourseworkUnits() {
  return courseworkIndex.UNITS.map(entry => ({
    ...entry,
    ...(entry.hasContent ? JSON.parse(readFileSync(join(COURSEWORK_DIR, `unit-${entry.id}.json`), 'utf8')) : {}),
  }));
}

describe('coursework units', () => {
  it('has unique ids and titles, with a matching content file for each index entry', () => {
    const ids = courseworkIndex.UNITS.map(u => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    const contentFiles = new Set(readdirSync(COURSEWORK_DIR));
    courseworkIndex.UNITS.forEach(entry => {
      expect(String(entry.title || '').trim()).not.toBe('');
      expect(contentFiles.has(`unit-${entry.id}.json`)).toBe(true);
      const unit = JSON.parse(readFileSync(join(COURSEWORK_DIR, `unit-${entry.id}.json`), 'utf8'));
      expect(unit.id).toBe(entry.id);
      expect(unit.title).toBe(entry.title);
      expect(unit.subtitle).toBe(entry.subtitle);
      expect(Boolean(unit.kanji?.length || unit.qaSections?.length || unit.vocabSections?.length || unit.grammarPractice?.length || unit.phraseChevrons?.length)).toBe(entry.hasContent);
    });
    expect(contentFiles).toEqual(new Set(courseworkIndex.UNITS.map(entry => `unit-${entry.id}.json`)));
  });

  it('uses only kanji that exist in the kanji data', () => {
    const missing = [];
    loadCourseworkUnits().forEach(u => (u.kanji || []).forEach(k => {
      if (!KANJI_GLYPHS.has(k.glyph)) missing.push(`unit ${u.id}: ${k.glyph}`);
    }));
    expect(missing).toEqual([]);
  });

  it('has vocabulary rows that are strings with a meaning', () => {
    const bad = [];
    loadCourseworkUnits().forEach(u => (u.vocabSections || []).forEach(s => (s.words || []).forEach((w, i) => {
      if (!Array.isArray(w) || w.length < 3 || !w.slice(0, 3).every(v => typeof v === 'string' && v.trim())) {
        bad.push(`unit ${u.id} word ${i}`);
      }
    })));
    expect(bad).toEqual([]);
  });
});
