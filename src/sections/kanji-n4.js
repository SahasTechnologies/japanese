import kanjiData from '../data/kanji-n4.json' with { type: 'json' };
// the JSON's inferred type is (string | string[][])[]; see src/types/data.d.ts
const KANJI = /** @type {import('../types/data').KanjiRow[]} */ (/** @type {unknown} */ (kanjiData.KANJI));
const { KANJI_GROUPS, RADICALS } = kanjiData;
import { shuffle } from '../utils/helpers.js';
import { updateBest, getState, toggleKanjiFlag, setVocabKanjiMode, setShowFurigana } from '../state.js';
import { runFullQuiz } from '../utils/fullQuiz.js';
import { speakWithBtn } from '../utils/tts.js';
import { srsCounts, srsQueue } from '../utils/srs.js';
import { mountSrsReview } from '../utils/srsReview.js';
// KanjiVG stroke data, pre-fetched at build time
import STROKES from '../data/kanjivg-strokes.json' with { type: 'json' };

let selKanji = null;
/** @type {'watch' | 'trace' | 'write'} */
let strokeMode = 'watch';


/** Build meaning quiz questions from kanji pool (or learned-only) */
export function kanjiQs4(n, onlyLearned = false) {
  const P = getState();
  let source = KANJI;
  if (onlyLearned) {
    source = KANJI.filter(k => (P.kanjiCanRead4 || P.kanjiLearned4 || []).includes(k[0]));
    if (source.length < 4) return [];
  }
  const pool = shuffle(source).slice(0, Math.min(n, source.length));
  return pool.map(k => {
    const correct = k[3];
    const distractors = shuffle(KANJI.filter(x => x[3] !== k[3])).slice(0, 3).map(x => x[3]);
    const options = shuffle([correct, ...distractors]);
    return { q: `<span class="big-kana">${k[0]}</span>`, options, a: options.indexOf(correct) };
  });
}

export function renderKanji4() {
  if (selKanji === null) renderKanjiList4();
  else renderKanjiDetail4();
}

function renderKanjiList4() {
  const main = document.getElementById('main');
  const P = getState();
  const learnedCount = (P.kanjiCanRead4 || P.kanjiLearned4 || []).length;
  const mode = P.vocabKanjiMode || 'learned';
  main.innerHTML = `
    <div class="sec-title">Kanji Trainer</div>
    <div class="sec-sub">139 N4 kanji grouped by theme. Tap a kanji to see stroke order and trace it.</div>
    <div class="btnrow" style="justify-content:flex-start;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn primary" id="kqbtn"><ion-icon name="help-circle-outline"></ion-icon> Meaning quiz</button>
      <button class="btn" id="klqbtn" ${learnedCount < 4 ? 'disabled title="Mark at least 4 kanji as learned"' : ''}>
        <ion-icon name="checkmark-done-outline"></ion-icon> Learned quiz (${learnedCount})
      </button>
      <button class="btn" id="ksrs-btn"><ion-icon name="layers-outline"></ion-icon> SRS review</button>
    </div>
    <div class="vocab-controls card" style="margin-bottom:14px;padding:12px 14px">
      <div class="vc-row">
        <span class="vc-label">Kanji display</span>
        <div class="seg-control" role="group" aria-label="Kanji display mode">
          <button type="button" class="seg ${mode === 'all' ? 'on' : ''}" data-mode="all">All kanji</button>
          <button type="button" class="seg ${mode === 'learned' ? 'on' : ''}" data-mode="learned">Learned only</button>
          <button type="button" class="seg ${mode === 'none' ? 'on' : ''}" data-mode="none">No kanji</button>
        </div>
      </div>
      <div class="vc-row" style="margin-top:10px">
        <label class="toggle-label" style="border:none;padding:0;background:transparent">
          <input type="checkbox" id="kfuri-toggle" ${P.showFurigana !== false ? 'checked' : ''}/>
          <span>Furigana (ruby readings)</span>
        </label>
      </div>
      <p style="font-size:12px;color:var(--ink2);margin-top:8px">Applies to vocabulary and example words across the app. Yellow tile = can read · Green = can read + write.</p>
    </div>
    <div id="kg"></div>`;

  const kg = document.getElementById('kg');
  let idx = 0;
  KANJI_GROUPS.forEach(g => {
    const lab = document.createElement('div');
    lab.className = 'kg-label';
    lab.innerHTML = `${g.name} <span class="mono" style="color:var(--ink2)">${g.n}</span>`;
    kg.appendChild(lab);

    const grid = document.createElement('div');
    grid.className = 'kanji-grid';
    for (let j = 0; j < g.n; j++) {
      const k = KANJI[idx++];
      const tile = document.createElement('div');
      const canRead = (P.kanjiCanRead4 || P.kanjiLearned4 || []).includes(k[0]);
      const canWrite = (P.kanjiCanWrite4 || []).includes(k[0]);
      let cls = 'ktile';
      if (canRead && canWrite) cls += ' can-both';
      else if (canRead) cls += ' can-read';
      tile.className = cls;
      tile.innerHTML = `<span class="k">${k[0]}</span>`;
      tile.title = k[3] + (canRead ? ' · can read' : '') + (canWrite ? ' · can write' : '');
      tile.onclick = () => { selKanji = k; strokeMode = 'watch'; renderKanji4(); };
      grid.appendChild(tile);
    }
    kg.appendChild(grid);
  });

  // SRS review over all kanji
  const kSrsCards = KANJI.map(k => ({
    id: `k:${k[0]}`,
    front: `<span class="big-kana">${k[0]}</span>`,
    back: `<div class="srs-meaning">${k[3]}</div><div class="srs-sub">ON ${k[1] || '–'} · KUN ${k[2] || '–'}</div>`,
  }));
  const kSrsIds = kSrsCards.map(c => c.id);
  const kSc = srsCounts(kSrsIds);
  const kSrsBtn = document.getElementById('ksrs-btn');
  if (kSrsBtn) {
    kSrsBtn.innerHTML = `<ion-icon name="layers-outline"></ion-icon> SRS review <b class="mono">${kSc.due + kSc.fresh}</b>`;
    kSrsBtn.onclick = () => mountSrsReview({
      title: 'Kanji, spaced repetition',
      cards: kSrsCards,
      queue: srsQueue(kSrsIds),
      onExit: renderKanjiList4,
    });
  }

  document.getElementById('kqbtn').onclick = () =>
    runFullQuiz(kanjiQs4(12), {
      onDone: (s, t) => updateBest('kanji4', s, t),
      onExit: renderKanjiList4,
      backLabel: '← Kanji Trainer',
    });

  document.querySelectorAll('.seg-control .seg').forEach(btn => {
    btn.onclick = () => { setVocabKanjiMode(btn.dataset.mode); renderKanjiList4(); };
  });
  const kf = document.getElementById('kfuri-toggle');
  if (kf) kf.onchange = e => { setShowFurigana(/** @type {HTMLInputElement} */ (e.target).checked); renderKanjiList4(); };

  const klq = document.getElementById('klqbtn');
  if (klq && !klq.disabled) {
    klq.onclick = () => {
      const qs = kanjiQs4(12, true);
      if (!qs.length) return;
      runFullQuiz(qs, {
        onDone: (s, t) => updateBest('kanji4', s, t),
        onExit: renderKanjiList4,
        backLabel: '← Kanji Trainer',
      });
    };
  }
}

function renderKanjiDetail4() {
  const k = selKanji;
  const P = getState();
  const rad = RADICALS[k[4]] || ['-', ''];
  const main = document.getElementById('main');

  main.innerHTML = `
    <button class="btn" id="bk-btn">← All kanji</button>
    <div class="card" style="margin-top:14px">
      <div class="kd-head">
        <div class="kd-glyph">${k[0]}</div>
        <div>
          <div style="font:700 22px var(--sans)">${k[3]}</div>
          <div style="margin-top:6px">
            <span class="chip on" title="On-yomi">ON ${k[1] || '–'}</span>
          </div>
          <div>
            <span class="chip kun" title="Kun-yomi">KUN ${k[2] || '–'}</span>
          </div>
        </div>
      </div>

      <div class="rad-row">
        <div class="rad-glyph">${k[4]}</div>
        <div>
          <div class="rad-label">Radical (部首)</div>
          <div style="font-weight:700">${rad[0]}</div>
          <div style="font-size:12.5px;color:var(--ink2)">${rad[1]}</div>
        </div>
      </div>

      <div class="mode-tabs" style="display:flex;gap:8px;margin:12px 0;flex-wrap:wrap">
        <button class="btn ${strokeMode === 'watch' ? 'red' : ''}" id="mw-btn"><ion-icon name="play-outline"></ion-icon> Watch</button>
        <button class="btn ${strokeMode === 'trace' ? 'red' : ''}" id="mt-btn"><ion-icon name="pencil-outline"></ion-icon> Trace</button>
        <button class="btn ${strokeMode === 'write' ? 'red' : ''}" id="md-btn"><ion-icon name="brush-outline"></ion-icon> Write</button>
      </div>

      <div class="kanji-detail">
        <div id="kp-mount"></div>
        <div>
          <h4 style="margin-bottom:10px;font-size:14px">Example words</h4>
          <div id="exw"></div>
          <div class="btnrow" style="margin-top:12px;justify-content:flex-start;flex-wrap:wrap">
            <button class="btn ${(P.kanjiCanRead4 || P.kanjiLearned4 || []).includes(k[0]) ? 'red' : 'primary'}" id="read-btn">
              ${(P.kanjiCanRead4 || P.kanjiLearned4 || []).includes(k[0])
                ? '<ion-icon name="checkmark-circle"></ion-icon> Can read'
                : 'Mark can read'}
            </button>
            <button class="btn ${(P.kanjiCanWrite4 || []).includes(k[0]) ? 'red' : ''}" id="write-btn">
              ${(P.kanjiCanWrite4 || []).includes(k[0])
                ? '<ion-icon name="checkmark-circle"></ion-icon> Can write'
                : 'Mark can write'}
            </button>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('bk-btn').onclick = () => { selKanji = null; renderKanji4(); };
  document.getElementById('mw-btn').onclick  = () => { strokeMode = 'watch'; renderKanjiDetail4(); };
  document.getElementById('mt-btn').onclick  = () => { strokeMode = 'trace'; renderKanjiDetail4(); };
  document.getElementById('md-btn').onclick  = () => { strokeMode = 'write'; renderKanjiDetail4(); };

  // Example words
  const exw = document.getElementById('exw');
  k[5].forEach(([word, reading, gloss]) => {
    const row = document.createElement('div');
    row.className = 'ex-row';
    row.innerHTML = `
      <span class="w">${word}</span><span class="r">${reading}</span><span class="g">${gloss}</span>
      <button class="btn icon-btn ex-speak" title="Listen" aria-label="Listen"><ion-icon name="volume-high-outline"></ion-icon></button>`;
    row.querySelector('.ex-speak').onclick = () => speakWithBtn(word, row.querySelector('.ex-speak'));
    exw.appendChild(row);
  });

  // Read / write toggles
  document.getElementById('read-btn').onclick = () => { toggleKanjiFlag(k[0], 'read', 'n4'); renderKanjiDetail4(); };
  document.getElementById('write-btn').onclick = () => { toggleKanjiFlag(k[0], 'write', 'n4'); renderKanjiDetail4(); };

  mountKanjiPractice4(document.getElementById('kp-mount'), k[0], { mode: strokeMode, showTabs: false });
}

/* ============================================================
   Reusable kanji stroke/trace widget, mounts into ANY container,
   fully self-contained (scoped queries, no global IDs), so several
   instances can exist on the page at once (e.g. one per Coursework
   kanji card).
   ============================================================ */
const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

const GUIDES = `
  <g class="grid-group">
    <rect class="guide-rect" x="0" y="0" width="109" height="109" fill="none" stroke-width="1" rx="2"/>
    <line class="guide-mid" x1="54.5" y1="0" x2="54.5" y2="109" stroke-width=".7" stroke-dasharray="3.5 3.5"/>
    <line class="guide-mid" x1="0" y1="54.5" x2="109" y2="54.5" stroke-width=".7" stroke-dasharray="3.5 3.5"/>
    <line class="guide-diag" x1="0" y1="0" x2="109" y2="109" stroke-width=".55" stroke-dasharray="2.5 4"/>
    <line class="guide-diag" x1="109" y1="0" x2="0" y2="109" stroke-width=".55" stroke-dasharray="2.5 4"/>
  </g>`;

/** glyph → { meaning, reading } for the dictation prompt */
const GLYPH_INFO = {};
KANJI.forEach(k => {
  GLYPH_INFO[k[0]] = {
    meaning: k[3],
    reading: (k[2] || k[1] || '').split(/[・/、,;]|;\s*/)[0].trim(),
  };
});

/**
 * Mount the stroke-order/trace/dictation widget into `root`.
 * @param {Element} root - empty container to render into
 * @param {string} glyph - the kanji (or kana) character
 * @param {{mode?: 'watch'|'trace'|'write', showTabs?: boolean, onModeChange?: (mode:string)=>void,
 *          label?: string, sub?: string}} opts
 *   label/sub override the dictation prompt (defaults from the KANJI data;
 *   pass them for kana, e.g. label 'a', sub 'あ').
 */
export function mountKanjiPractice4(root, glyph, opts = {}) {
  let mode = opts.mode || 'watch';
  const showTabs = opts.showTabs !== false; // hide when the host page renders its own mode tabs

  function paint() {
    root.dataset.glyph = glyph;
    root.innerHTML = `
      ${showTabs ? `
      <div class="mode-tabs" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <button class="btn ${mode === 'watch' ? 'red' : ''}" data-role="mw"><ion-icon name="play-outline"></ion-icon> Watch</button>
        <button class="btn ${mode === 'trace' ? 'red' : ''}" data-role="mt"><ion-icon name="pencil-outline"></ion-icon> Trace</button>
        <button class="btn ${mode === 'write' ? 'red' : ''}" data-role="md"><ion-icon name="brush-outline"></ion-icon> Write</button>
      </div>` : ''}
      ${mode === 'write' ? `
      <div class="dict-prompt" data-role="prompt"></div>` : ''}
      <div class="canvas-wrap ${mode !== 'watch' ? 'trace' : ''}" data-role="cw">
        <svg data-role="stage" viewBox="-8 -8 125 125"></svg>
        <div class="stamp" data-role="stamp">完</div>
      </div>
      <div data-role="ctl"></div>
      <div class="tp-msg" data-role="tpmsg"></div>`;

    if (showTabs) {
      root.querySelector('[data-role="mw"]').onclick = () => { mode = 'watch'; opts.onModeChange?.(mode); paint(); };
      root.querySelector('[data-role="mt"]').onclick = () => { mode = 'trace'; opts.onModeChange?.(mode); paint(); };
      root.querySelector('[data-role="md"]').onclick = () => { mode = 'write'; opts.onModeChange?.(mode); paint(); };
    }

    loadKanjiStrokes(root, glyph, mode, opts);
  }

  paint();
}

function loadKanjiStrokes(root, ch, mode, opts = {}) {
  const svg  = root.querySelector('[data-role="stage"]');
  const cw   = root.querySelector('[data-role="cw"]');
  const ctl  = root.querySelector('[data-role="ctl"]');
  const msg  = root.querySelector('[data-role="tpmsg"]');

  svg.innerHTML = '';
  cw.classList.remove('trace');
  root.querySelector('[data-role="stamp"]')?.classList.remove('show');

  const ds = STROKES[ch];
  if (!ds || ds.length === 0) {
    msg.textContent = 'Stroke data not available for this character.';
    msg.className = 'tp-msg err';
    return;
  }

  svg.innerHTML = GUIDES;

  const ghostG  = svgEl('g', {});
  const strokeG = svgEl('g', {});
  svg.appendChild(ghostG);
  svg.appendChild(strokeG);

  const paths = [];
  ds.forEach(d => {
    ghostG.appendChild(svgEl('path', { d, class: 'ghost' }));
    const sp = svgEl('path', { d, class: 'stroke' });
    // Hidden until its animation starts, a fully dash-offset path with round
    // caps can still render a stray dot at the start point in some browsers.
    sp.style.visibility = 'hidden';
    strokeG.appendChild(sp);
    const len = sp.getTotalLength();
    sp.style.strokeDasharray = len;
    sp.style.strokeDashoffset = len;
    paths.push({ el: sp, len, d });
  });

  if (mode === 'watch') {
    // Stroke numbers are a watch-mode aid; trace mode uses the arrow guide instead
    const numG = svgEl('g', {});
    svg.appendChild(numG);
    paths.forEach((p, j) => {
      const m  = p.d.match(/M\s*([-0-9.]+)[\s,]+([-0-9.]+)/);
      const sx = Math.min(Math.max(m ? +m[1] : 0, 3), 106);
      const sy = Math.min(Math.max(m ? +m[2] : 0, 3), 106);
      p.sx = sx; p.sy = sy;
      const g = svgEl('g', {});
      g.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 3.4, class: 'stroke-num-dot' }));
      const tx = svgEl('text', { x: sx, y: sy, dy: '0.34em', 'text-anchor': 'middle' });
      tx.textContent = j + 1;
      tx.setAttribute('fill', '#fff');
      tx.setAttribute('font-size', '4.9');
      tx.setAttribute('font-family', 'IBM Plex Mono');
      g.appendChild(tx);
      numG.appendChild(g);
    });
    setupWatch(root, paths, ctl);
  } else if (mode === 'write') {
    // Dictation: no outline, no guide, draw from the meaning/reading prompt
    strokeG.style.display = 'none';
    ghostG.style.display = 'none';
    const info = GLYPH_INFO[ch] || {};
    setupDictation(root, paths, svg, cw, ctl, msg, ghostG, {
      label: opts.label ?? info.meaning ?? '',
      sub: opts.sub ?? info.reading ?? '',
    });
  } else {
    // The animated stroke layer is watch-mode only; hiding it entirely also
    // guarantees no stray "dot" artifacts can appear while tracing.
    strokeG.style.display = 'none';
    setupTrace(root, paths, svg, cw, ctl, msg);
  }
}

/* ---- Watch mode ---- */
function setupWatch(root, paths, ctl) {
  ctl.innerHTML = `
    <div class="btnrow" style="margin-top:12px">
      <button class="btn primary" data-role="play-btn"><ion-icon name="play-outline"></ion-icon> Replay</button>
      <button class="btn" data-role="rst-btn"><ion-icon name="refresh-outline"></ion-icon> Restart</button>
    </div>`;

  let i = 0, playing = false, raf = null;

  function reset() {
    paths.forEach(p => { p.el.style.strokeDashoffset = p.len; p.el.style.visibility = 'hidden'; p.el.classList.remove('current'); });
    i = 0;
    root.querySelector('[data-role="stamp"]')?.classList.remove('show');
  }

  function finishStroke(j) {
    paths[j].el.style.strokeDashoffset = 0;
    paths[j].el.classList.remove('current');
    if (j + 1 >= paths.length) root.querySelector('[data-role="stamp"]')?.classList.add('show');
  }

  function step() {
    if (i >= paths.length) {
      playing = false;
      return;
    }
    const p = paths[i];
    p.el.style.visibility = 'visible';
    p.el.classList.add('current');
    const dur = Math.max(160, (p.len / 210) * 1000);
    const t0 = performance.now();
    function fr(now) {
      const pr = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - pr, 1.35);
      p.el.style.strokeDashoffset = p.len * (1 - ease);
      if (pr < 1) {
        raf = requestAnimationFrame(fr);
      } else {
        finishStroke(i);
        i++;
        if (playing && i < paths.length) setTimeout(step, 200);
        else playing = false;
      }
    }
    raf = requestAnimationFrame(fr);
  }

  function play() {
    if (playing) return;
    if (i >= paths.length) reset();
    playing = true;
    step();
  }

  ctl.querySelector('[data-role="play-btn"]').onclick = () => play();
  ctl.querySelector('[data-role="rst-btn"]').onclick = () => {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    reset();
    setTimeout(play, 80);
  };

  reset();
  setTimeout(play, 180);
}

/* ---- Trace mode ---- */
const SAMPLES = 22;

/* Small arrow polygon pointing along +X, centered on (0,0), rotated into
   place for both the start button and the end-of-stroke arrowhead. */
const ARROW_PTS = '-1.5,-2.1 2.3,0 -1.5,2.1';

/** Start/end points and travel direction (deg) of a stroke path */
function pathEnds(el) {
  const L = el.getTotalLength();
  const a = el.getPointAtLength(0);
  const b = el.getPointAtLength(Math.min(2.5, L));
  const c = el.getPointAtLength(L);
  const d = el.getPointAtLength(Math.max(0, L - 2.5));
  const deg = (p, q) => Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
  return { sx: a.x, sy: a.y, sAng: deg(a, b), ex: c.x, ey: c.y, eAng: deg(d, c) };
}

function resample(poly, n) {
  if (poly.length < 2) return null;
  const d = [0];
  for (let i = 1; i < poly.length; i++)
    d[i] = d[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
  const total = d[d.length - 1];
  if (total < 0.001) return null;
  const out = [];
  let seg = 1;
  for (let i = 0; i < n; i++) {
    const t = (total * i) / (n - 1);
    while (seg < poly.length - 1 && d[seg] < t) seg++;
    const d0 = d[seg - 1], d1 = d[seg];
    const f = d1 > d0 ? (t - d0) / (d1 - d0) : 0;
    out.push([
      poly[seg - 1][0] + (poly[seg][0] - poly[seg - 1][0]) * f,
      poly[seg - 1][1] + (poly[seg][1] - poly[seg - 1][1]) * f,
    ]);
  }
  return out;
}

function distStats(a, b) {
  let s = 0, mx = 0;
  for (let i = 0; i < a.length; i++) {
    const dd = Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]);
    s += dd;
    if (dd > mx) mx = dd;
  }
  return { mean: s / a.length, max: mx };
}

function setupTrace(root, paths, svg, cw, ctl, msg) {
  cw.classList.add('trace');
  let showGuide = true;
  let showGhost = true;
  let showGrid = true;
  const gridGroup = svg.querySelector('.grid-group');

  ctl.innerHTML = `
    <div class="btnrow" style="margin-top:12px;flex-wrap:wrap">
      <button class="btn" data-role="undo-btn"><ion-icon name="arrow-undo-outline"></ion-icon> Undo</button>
      <button class="btn" data-role="rst-btn"><ion-icon name="refresh-outline"></ion-icon> Reset</button>
      <button class="btn" data-role="show-btn"><ion-icon name="eye-outline"></ion-icon> Show order</button>
    </div>
    <div class="btnrow" style="margin-top:8px;flex-wrap:wrap">
      <button class="btn" data-role="guide-btn"><ion-icon name="locate-outline"></ion-icon> Guide: On</button>
      <button class="btn" data-role="ghost-btn"><ion-icon name="layers-outline"></ion-icon> Outline: On</button>
      <button class="btn" data-role="grid-btn"><ion-icon name="grid-outline"></ion-icon> Grid lines: On</button>
    </div>
    <p style="font-size:12px;color:var(--ink2);margin-top:8px">Turn everything off for a completely freehand challenge.</p>`;

  const targetG = svgEl('g', {});
  const doneG   = svgEl('g', {});
  const drawG   = svgEl('g', {});
  svg.appendChild(targetG);
  svg.appendChild(doneG);
  svg.appendChild(drawG);

  const allGs = [...svg.querySelectorAll(':scope > g')];
  let ghostGroup = null;
  for (const g of allGs) {
    if (g.querySelector('path.ghost')) { ghostGroup = g; break; }
  }

  const samples = paths.map(p => {
    const L = p.el.getTotalLength();
    const pts = [];
    for (let i = 0; i < SAMPLES; i++) {
      const pt = p.el.getPointAtLength((L * i) / (SAMPLES - 1));
      pts.push([pt.x, pt.y]);
    }
    return { pts, len: L };
  });

  // Start/end geometry for the arrow guide, computed once per stroke
  const ends = paths.map(p => pathEnds(p.el));

  let cur = 0, drawing = false, pts = [], curLine = null, busy = false;

  function setGhostVisible(on) {
    showGhost = on;
    if (ghostGroup) ghostGroup.style.display = on ? '' : 'none';
    ctl.querySelector('[data-role="ghost-btn"]').innerHTML =
      `<ion-icon name="layers-outline"></ion-icon> Outline: ${on ? 'On' : 'Off'}`;
  }

  function setGuideVisible(on) {
    showGuide = on;
    ctl.querySelector('[data-role="guide-btn"]').innerHTML =
      `<ion-icon name="locate-outline"></ion-icon> Guide: ${on ? 'On' : 'Off'}`;
    showTarget();
  }

  function showTarget() {
    targetG.innerHTML = '';
    if (cur >= paths.length) return;
    if (!showGuide) return;
    const e = ends[cur];
    // Wide "road" under the dashed line, Duolingo-style
    targetG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-road' }));
    targetG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-target' }));
    // Arrowhead showing travel direction at the end of the stroke
    targetG.appendChild(svgEl('polygon', {
      points: ARROW_PTS, class: 'trace-arrow-head',
      transform: `translate(${e.ex.toFixed(2)} ${e.ey.toFixed(2)}) rotate(${e.eAng.toFixed(1)})`,
    }));
    // Round start button with an arrow, showing where to begin
    const sx = Math.min(Math.max(e.sx, 3), 106);
    const sy = Math.min(Math.max(e.sy, 3), 106);
    targetG.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 5, class: 'trace-start-btn' }));
    targetG.appendChild(svgEl('polygon', {
      points: ARROW_PTS, class: 'trace-start-arrow',
      transform: `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${e.sAng.toFixed(1)})`,
    }));
  }

  function updMsg() {
    if (cur >= paths.length) {
      msg.textContent = 'Complete! Beautiful.';
      msg.className = 'tp-msg ok';
      root.querySelector('[data-role="stamp"]')?.classList.add('show');
    } else if (showGuide) {
      msg.textContent = `Stroke ${cur + 1} of ${paths.length}, start at the arrow`;
      msg.className = 'tp-msg';
    } else {
      msg.textContent = `Stroke ${cur + 1} of ${paths.length}, freehand (no guide)`;
      msg.className = 'tp-msg';
    }
  }

  function shakeCanvas() {
    cw.classList.remove('shake');
    void cw.offsetWidth;
    cw.classList.add('shake');
  }

  function evaluate() {
    if (pts.length < 3) return { ok: false, msg: 'Draw the whole stroke in one motion.' };
    const s = samples[cur];
    const u = resample(pts, SAMPLES);
    if (!u) return { ok: false, msg: 'Draw the whole stroke.' };
    let uL = 0;
    for (let i = 1; i < pts.length; i++)
      uL += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (uL < s.len * 0.3) return { ok: false, msg: 'Too short, follow the whole stroke.' };
    const fwd = distStats(u, s.pts);
    const rev = distStats([...u].reverse(), s.pts);
    if (rev.mean < fwd.mean * 0.8) return { ok: false, msg: 'Wrong direction.' };
    if (showGuide) {
      const sd = Math.hypot(u[0][0] - s.pts[0][0], u[0][1] - s.pts[0][1]);
      if (sd > 15) return { ok: false, msg: 'Start closer to the arrow.' };
    }
    if (fwd.mean > (showGuide ? 8.6 : 12) || fwd.max > (showGuide ? 19 : 28)) {
      return { ok: false, msg: 'Off the stroke, try again.' };
    }
    return { ok: true };
  }

  function accept() {
    curLine?.remove(); curLine = null;
    doneG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-done', pathLength: 1 }));
    cur++;
    showTarget();
    updMsg();
  }

  function reject(res) {
    curLine?.remove(); curLine = null;
    msg.textContent = res.msg;
    msg.className = 'tp-msg err';
    shakeCanvas();
  }

  function getXY(ev) {
    const rect = svg.getBoundingClientRect();
    return [
      ((ev.clientX - rect.left) / rect.width)  * 125 - 8,
      ((ev.clientY - rect.top)  / rect.height) * 125 - 8,
    ];
  }

  svg.onpointerdown = ev => {
    if (busy || cur >= paths.length) return;
    ev.preventDefault();
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    drawing = true;
    pts = [getXY(ev)];
    curLine = svgEl('polyline', { class: 'trace-user', points: `${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` });
    drawG.appendChild(curLine);
  };

  svg.onpointermove = ev => {
    if (!drawing) return;
    const p = getXY(ev), last = pts[pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.6) {
      pts.push(p);
      curLine.setAttribute('points', pts.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' '));
    }
  };

  const end = () => {
    if (!drawing) return;
    drawing = false;
    const r = evaluate();
    r.ok ? accept() : reject(r);
  };
  svg.onpointerup = end;
  svg.onpointercancel = end;

  ctl.querySelector('[data-role="undo-btn"]').onclick = () => {
    if (busy || cur === 0) return;
    cur--;
    doneG.lastElementChild?.remove();
    root.querySelector('[data-role="stamp"]')?.classList.remove('show');
    showTarget();
    updMsg();
  };

  ctl.querySelector('[data-role="rst-btn"]').onclick = () => {
    if (busy) return;
    drawG.innerHTML = '';
    doneG.innerHTML = '';
    cur = 0;
    root.querySelector('[data-role="stamp"]')?.classList.remove('show');
    showTarget();
    updMsg();
  };

  ctl.querySelector('[data-role="show-btn"]').onclick = () => {
    if (busy || !paths.length) return;
    busy = true;
    targetG.innerHTML = '';
    const prevDisplay = doneG.style.display;
    doneG.style.display = 'none';
    drawG.innerHTML = '';
    paths.forEach((p, i) => {
      const pp = svgEl('path', { d: p.d, class: 'replay-anim', pathLength: 1 });
      pp.style.animationDelay = `${i * 0.55}s`;
      targetG.appendChild(pp);
    });
    setTimeout(() => {
      [...targetG.querySelectorAll('path.replay-anim')].forEach(el => el.remove());
      doneG.style.display = prevDisplay;
      busy = false;
      showTarget();
      updMsg();
    }, paths.length * 550 + 680);
  };

  ctl.querySelector('[data-role="guide-btn"]').onclick = () => setGuideVisible(!showGuide);
  ctl.querySelector('[data-role="ghost-btn"]').onclick = () => setGhostVisible(!showGhost);
  ctl.querySelector('[data-role="grid-btn"]').onclick = () => {
    showGrid = !showGrid;
    if (gridGroup) gridGroup.style.display = showGrid ? '' : 'none';
    ctl.querySelector('[data-role="grid-btn"]').innerHTML =
      `<ion-icon name="grid-outline"></ion-icon> Grid lines: ${showGrid ? 'On' : 'Off'}`;
  };

  showTarget();
  updMsg();
}

/* ---- Dictation (Write) mode ----
   No outline, no guide: the prompt shows the meaning/reading and the user
   writes each stroke from memory. Strokes are checked one at a time in
   order (direction-agnostic). After two misses on the same stroke the
   dashed guide for that stroke appears as a hint. */
function setupDictation(root, paths, svg, cw, ctl, msg, ghostG, prompt) {
  cw.classList.add('trace');

  const promptEl = root.querySelector('[data-role="prompt"]');
  if (promptEl) {
    promptEl.innerHTML = `
      <span class="dict-glyph">${root.dataset.glyph || ''}</span>
      <span class="dict-meta">
        ${prompt.label ? `<span class="dict-meaning">${prompt.label}</span>` : ''}
        ${prompt.sub ? `<span class="dict-reading">${prompt.sub}</span>` : ''}
      </span>`;
  }

  ctl.innerHTML = `
    <div class="btnrow" style="margin-top:12px;flex-wrap:wrap">
      <button class="btn" data-role="undo-btn"><ion-icon name="arrow-undo-outline"></ion-icon> Undo</button>
      <button class="btn" data-role="rst-btn"><ion-icon name="refresh-outline"></ion-icon> Reset</button>
      <button class="btn" data-role="peek-btn"><ion-icon name="eye-outline"></ion-icon> Peek</button>
      <button class="btn" data-role="show-btn"><ion-icon name="list-outline"></ion-icon> Show order</button>
    </div>
    <p style="font-size:12px;color:var(--ink2);margin-top:8px">Write each stroke in order. After two misses the guide appears as a hint.</p>`;

  const targetG = svgEl('g', {});
  const doneG   = svgEl('g', {});
  const drawG   = svgEl('g', {});
  svg.appendChild(targetG);
  svg.appendChild(doneG);
  svg.appendChild(drawG);

  const samples = paths.map(p => {
    const L = p.el.getTotalLength();
    const pts = [];
    for (let i = 0; i < SAMPLES; i++) {
      const pt = p.el.getPointAtLength((L * i) / (SAMPLES - 1));
      pts.push([pt.x, pt.y]);
    }
    return { pts, len: L };
  });
  const ends = paths.map(p => pathEnds(p.el));

  let cur = 0, misses = 0, drawing = false, pts = [], curLine = null, busy = false;

  function showHintGuide(on) {
    targetG.innerHTML = '';
    if (!on || cur >= paths.length) return;
    const e = ends[cur];
    targetG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-road' }));
    targetG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-target' }));
    targetG.appendChild(svgEl('polygon', {
      points: ARROW_PTS, class: 'trace-arrow-head',
      transform: `translate(${e.ex.toFixed(2)} ${e.ey.toFixed(2)}) rotate(${e.eAng.toFixed(1)})`,
    }));
    const sx = Math.min(Math.max(e.sx, 3), 106);
    const sy = Math.min(Math.max(e.sy, 3), 106);
    targetG.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 5, class: 'trace-start-btn' }));
    targetG.appendChild(svgEl('polygon', {
      points: ARROW_PTS, class: 'trace-start-arrow',
      transform: `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${e.sAng.toFixed(1)})`,
    }));
  }

  function updMsg() {
    if (cur >= paths.length) {
      msg.textContent = 'Complete! Beautiful.';
      msg.className = 'tp-msg ok';
      root.querySelector('[data-role="stamp"]')?.classList.add('show');
    } else {
      msg.textContent = `Stroke ${cur + 1} of ${paths.length}`;
      msg.className = 'tp-msg';
    }
  }

  function shakeCanvas() {
    cw.classList.remove('shake');
    void cw.offsetWidth;
    cw.classList.add('shake');
  }

  function evaluate() {
    if (pts.length < 3) return { ok: false, msg: 'Draw the whole stroke in one motion.' };
    const s = samples[cur];
    const u = resample(pts, SAMPLES);
    if (!u) return { ok: false, msg: 'Draw the whole stroke.' };
    let uL = 0;
    for (let i = 1; i < pts.length; i++)
      uL += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (uL < s.len * 0.35) return { ok: false, msg: 'Too short, draw the whole stroke.' };
    // direction-agnostic: a stroke drawn backwards still counts
    const fwd = distStats(u, s.pts);
    const rev = distStats([...u].reverse(), s.pts);
    const d = fwd.mean < rev.mean ? fwd : rev;
    if (d.mean > 12 || d.max > 30) return { ok: false, msg: 'Not this stroke, check its shape and position.' };
    return { ok: true };
  }

  function accept() {
    curLine?.remove(); curLine = null;
    doneG.appendChild(svgEl('path', { d: paths[cur].d, class: 'trace-done' }));
    cur++;
    misses = 0;
    showHintGuide(false);
    updMsg();
  }

  function reject(res) {
    curLine?.remove(); curLine = null;
    misses++;
    msg.textContent = res.msg;
    msg.className = 'tp-msg err';
    shakeCanvas();
    if (misses >= 2 && cur < paths.length) {
      showHintGuide(true);
      msg.textContent = `Hint: stroke ${cur + 1}, follow the dashed line.`;
    }
  }

  function getXY(ev) {
    const rect = svg.getBoundingClientRect();
    return [
      ((ev.clientX - rect.left) / rect.width)  * 125 - 8,
      ((ev.clientY - rect.top)  / rect.height) * 125 - 8,
    ];
  }

  svg.onpointerdown = ev => {
    if (busy || cur >= paths.length) return;
    ev.preventDefault();
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    drawing = true;
    pts = [getXY(ev)];
    curLine = svgEl('polyline', { class: 'trace-user', points: `${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` });
    drawG.appendChild(curLine);
  };

  svg.onpointermove = ev => {
    if (!drawing) return;
    const p = getXY(ev), last = pts[pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.6) {
      pts.push(p);
      curLine.setAttribute('points', pts.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' '));
    }
  };

  const end = () => {
    if (!drawing) return;
    drawing = false;
    const r = evaluate();
    r.ok ? accept() : reject(r);
  };
  svg.onpointerup = end;
  svg.onpointercancel = end;

  ctl.querySelector('[data-role="undo-btn"]').onclick = () => {
    if (busy || cur === 0) return;
    cur--;
    misses = 0;
    doneG.lastElementChild?.remove();
    showHintGuide(false);
    root.querySelector('[data-role="stamp"]')?.classList.remove('show');
    updMsg();
  };

  ctl.querySelector('[data-role="rst-btn"]').onclick = () => {
    if (busy) return;
    drawG.innerHTML = '';
    doneG.innerHTML = '';
    cur = 0;
    misses = 0;
    showHintGuide(false);
    root.querySelector('[data-role="stamp"]')?.classList.remove('show');
    updMsg();
  };

  ctl.querySelector('[data-role="peek-btn"]').onclick = () => {
    if (busy) return;
    busy = true;
    ghostG.style.display = '';
    setTimeout(() => { ghostG.style.display = 'none'; busy = false; }, 1500);
  };

  ctl.querySelector('[data-role="show-btn"]').onclick = () => {
    if (busy || !paths.length) return;
    busy = true;
    const prevDisplay = doneG.style.display;
    doneG.style.display = 'none';
    drawG.innerHTML = '';
    paths.forEach((p, i) => {
      const pp = svgEl('path', { d: p.d, class: 'replay-anim', pathLength: 1 });
      pp.style.animationDelay = `${i * 0.55}s`;
      svg.appendChild(pp);
    });
    setTimeout(() => {
      [...svg.querySelectorAll('path.replay-anim')].forEach(el => el.remove());
      doneG.style.display = prevDisplay;
      busy = false;
    }, paths.length * 550 + 680);
  };

  updMsg();
}
