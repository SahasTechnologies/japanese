/**
 * Spaced repetition hub. Replaces the old hand-sorted flashcard piles: each
 * deck is scheduled by the SM-2 engine in utils/srs.js, so cards come back when
 * they are due instead of being sorted into Know / Don't know by hand.
 */
import kana from '../data/kana.json' with { type: 'json' };
import kanjiData from '../data/kanji.json' with { type: 'json' };
import VOCAB from '../data/vocab.json' with { type: 'json' };
import kanjiData4 from '../data/kanji-n4.json' with { type: 'json' };
import VOCAB4 from '../data/vocab-n4.json' with { type: 'json' };
import { formatVocabWord } from '../state.js';
import { srsCounts, srsQueue } from '../utils/srs.js';
import { mountSrsReview } from '../utils/srsReview.js';

const { HIRA, KATA } = kana;
const { KANJI } = kanjiData;
const { KANJI: KANJI4 } = kanjiData4;
const ALLVOCAB = Object.values(VOCAB).flat();
const ALLVOCAB4 = Object.values(VOCAB4).flat();

const DECKS = {
  vocab: {
    label: 'Vocabulary · N5',
    group: 'N5',
    build: () => ALLVOCAB.map(w => ({
      id: `srs:vocab:${w[0]}`,
      front: `<span class="srs-jp">${formatVocabWord(w[0], w[1])}</span>`,
      back: `<div class="srs-meaning">${w[2]}</div><div class="srs-sub">${w[1]}</div>`,
      speak: w[0],
    })),
  },
  kanji: {
    label: 'Kanji · N5',
    group: 'N5',
    build: () => KANJI.map(k => ({
      id: `srs:kanji:${k[0]}`,
      front: `<span class="srs-jp big">${k[0]}</span>`,
      back: `<div class="srs-meaning">${k[3]}</div><div class="srs-sub">ON ${k[1] || '–'} · KUN ${k[2] || '–'}</div>`,
      speak: k[0],
    })),
  },
  hira: {
    label: 'Hiragana',
    group: 'N5',
    build: () => HIRA.map(([ch, r]) => ({
      id: `srs:hira:${ch}`,
      front: `<span class="srs-jp big">${ch}</span>`,
      back: `<div class="srs-meaning mono">${r}</div>`,
      speak: ch,
    })),
  },
  kata: {
    label: 'Katakana',
    group: 'N5',
    build: () => KATA.map(([ch, r]) => ({
      id: `srs:kata:${ch}`,
      front: `<span class="srs-jp big">${ch}</span>`,
      back: `<div class="srs-meaning mono">${r}</div>`,
      speak: ch,
    })),
  },
  vocab4: {
    label: 'Vocabulary · N4',
    group: 'N4',
    build: () => ALLVOCAB4.map(w => ({
      id: `srs:vocab4:${w[0]}`,
      front: `<span class="srs-jp">${formatVocabWord(w[0], w[1], null, 'n4')}</span>`,
      back: `<div class="srs-meaning">${w[2]}</div><div class="srs-sub">${w[1]}</div>`,
      speak: w[0],
    })),
  },
  kanji4: {
    label: 'Kanji · N4',
    group: 'N4',
    build: () => KANJI4.map(k => ({
      id: `srs:kanji4:${k[0]}`,
      front: `<span class="srs-jp big">${k[0]}</span>`,
      back: `<div class="srs-meaning">${k[3]}</div><div class="srs-sub">ON ${k[1] || '–'} · KUN ${k[2] || '–'}</div>`,
      speak: k[0],
    })),
  },
};

export function renderSrs() {
  const main = document.getElementById('main');
  main.innerHTML = `
    <div class="sec-title">Spaced repetition</div>
    <div class="sec-sub">Cards come back when they are due. Press <b>Space</b> to flip a card, then rate it 1 (again) to 4 (easy).</div>
    <div class="srs-decks" id="srs-decks"></div>`;

  const grid = document.getElementById('srs-decks');
  Object.values(DECKS).forEach(deck => {
    const cards = deck.build();
    const ids = cards.map(c => c.id);
    const counts = srsCounts(ids);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'srs-deck card';
    tile.innerHTML = `
      <span class="srs-deck-group">${deck.group}</span>
      <span class="srs-deck-name">${deck.label}</span>
      <span class="srs-deck-counts mono">
        <b>${counts.due + counts.fresh}</b> to study
        <span>${counts.due} due · ${counts.fresh} new · ${counts.total} cards</span>
      </span>`;
    tile.onclick = () => {
      const queue = srsQueue(ids);
      if (!queue.length) {
        main.innerHTML = `
          <div class="sec-title">${deck.label}</div>
          <div class="sec-sub">Nothing is due right now. Come back tomorrow, or review tomorrow's cards anyway.</div>
          <div class="btnrow" style="justify-content:flex-start">
            <button class="btn primary" id="srs-anyway">Study ${ids.length} cards anyway</button>
            <button class="btn" id="srs-back">Back to decks</button>
          </div>`;
        document.getElementById('srs-anyway').onclick = () => mountSrsReview({
          title: deck.label,
          cards,
          queue: srsQueue(ids, { newLimit: 20, dueLimit: 100 }),
          onExit: renderSrs,
          backLabel: 'Back to decks',
        });
        document.getElementById('srs-back').onclick = renderSrs;
        return;
      }
      mountSrsReview({ title: deck.label, cards, queue, onExit: renderSrs, backLabel: 'Back to decks' });
    };
    grid.appendChild(tile);
  });
}
