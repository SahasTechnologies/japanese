import { jpNum } from '../utils/helpers.js';
import { fetchWordOfTheDay } from '../utils/wotd.js';
import { speakWithBtn } from '../utils/tts.js';
import courseworkIndex from '../data/coursework-index.json' with { type: 'json' };
const { UNITS } = courseworkIndex;
const escHtml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const N5_LEVEL = {
  id: 'n5',
  label: 'JLPT N5',
  desc: 'Kana, 108 kanji, vocabulary, grammar, reading, listening, mock test and placement.',
};
const N4_LEVEL = {
  id: 'n4',
  label: 'JLPT N4',
  desc: '139 kanji, vocabulary, grammar, reading and listening practice.',
};

let navigateHome = null;

function studyChipHtml(u) {
  return `<button type="button" class="unit-chip" data-unit="${u.id}" aria-pressed="false">
    <span class="unit-chip-num">${jpNum(u.id)}</span>
    <span class="unit-chip-title">${escHtml(u.title)}</span>
    <span class="unit-chip-sub">${escHtml(u.subtitle)}</span>
  </button>`;
}

/** Quiz across every unit the learner ticked on the landing screen. */
async function quizUnits(ids, statusEl) {
  statusEl.textContent = 'Loading the units you picked…';
  const [{ loadCourseworkUnit }, { unitVocabPool }, { runFullQuiz }, { shuffle }, state] = await Promise.all([
    import('../data/courseworkData.js'),
    import('../utils/courseworkPool.js'),
    import('../utils/fullQuiz.js'),
    import('../utils/helpers.js'),
    import('../state.js'),
  ]);
  const units = await Promise.all(ids.map(id => loadCourseworkUnit(id)));
  const pool = units.flatMap(u => unitVocabPool(u));
  if (pool.length < 4) throw new Error('those units do not have enough vocabulary yet');
  const picks = shuffle(pool).slice(0, Math.min(20, pool.length));
  const questions = picks.map(w => {
    const correct = w[2];
    const options = shuffle([correct, ...shuffle(pool.filter(x => x[2] !== correct)).slice(0, 3).map(x => x[2])]);
    return {
      q: `<span class="big-kana">${escHtml(w[0])}</span><div class="qz-kana">${escHtml(w[1])}</div>`,
      options,
      a: options.indexOf(correct),
    };
  });
  statusEl.textContent = '';
  runFullQuiz(questions, {
    backLabel: '← Study',
    onExit: () => renderHome(navigateHome),
    onDone: (score, total) => state.updateBest('coursework-study', score, total),
  });
}

export function renderHome(navigate) {
  navigateHome = navigate;
  const main = document.getElementById('main');
  const units = UNITS.filter(u => u.hasContent);
  main.innerHTML = `
    <div class="landing-head">
      <h1 class="landing-title">Japanese Study</h1>
      <p class="landing-sub">Everything from class, plus the JLPT N5 and N4 syllabus.</p>
    </div>

    <section class="card study-block">
      <div class="study-head">
        <h2>Study</h2>
        <p>Pick any coursework units and quiz yourself across all of them.</p>
      </div>
      <div class="study-chips" id="study-chips">${units.map(studyChipHtml).join('')}</div>
      <div class="study-actions">
        <button class="btn" type="button" id="study-all">Select all</button>
        <button class="btn primary" type="button" id="study-quiz" disabled>Quiz selected</button>
      </div>
      <div class="study-status" id="study-status"></div>
    </section>

    <div id="wotd-mount"></div>

    <section class="level-row">
      ${[N5_LEVEL, N4_LEVEL].map(l => `
        <button class="level-btn" type="button" data-level="${l.id}">
          <span class="level-btn-label">${l.label}</span>
          <span class="level-btn-desc">${l.desc}</span>
          <span class="level-btn-cta">Open ${l.label} →</span>
        </button>`).join('')}
    </section>`;

  const chips = [...main.querySelectorAll('.unit-chip')];
  const quizBtn = document.getElementById('study-quiz');
  const status = document.getElementById('study-status');
  const selected = () => chips.filter(chip => chip.classList.contains('on')).map(chip => Number(chip.dataset.unit));

  function sync() {
    const count = selected().length;
    quizBtn.disabled = count === 0;
    quizBtn.textContent = count ? `Quiz ${count} unit${count === 1 ? '' : 's'}` : 'Quiz selected';
  }

  function setChip(chip, on) {
    chip.classList.toggle('on', on);
    chip.setAttribute('aria-pressed', String(on));
  }

  chips.forEach(chip => {
    chip.onclick = () => { setChip(chip, !chip.classList.contains('on')); sync(); };
  });

  document.getElementById('study-all').onclick = () => {
    const allOn = chips.every(chip => chip.classList.contains('on'));
    chips.forEach(chip => setChip(chip, !allOn));
    sync();
  };

  quizBtn.onclick = () => {
    const ids = selected();
    if (!ids.length) return;
    quizUnits(ids, status).catch(err => {
      status.textContent = `Could not build the quiz: ${err && err.message ? err.message : err}`;
    });
  };

  main.querySelectorAll('.level-btn').forEach(btn => {
    btn.onclick = () => navigate(btn.dataset.level === 'n4' ? 'kanji4' : 'kana');
  });

  mountWordOfTheDay();
}

function wotdSkeletonHtml() {
  return `
    <div class="card wotd-card" id="wotd-card">
      <div class="wotd-head"><ion-icon name="calendar-outline"></ion-icon> Japanese Word of the Day</div>
      <div class="wotd-loading">Fetching today's word…</div>
    </div>`;
}

function wotdContentHtml(d) {
  if (!d) {
    return `
      <div class="card wotd-card" id="wotd-card">
        <div class="wotd-head"><ion-icon name="calendar-outline"></ion-icon> Japanese Word of the Day</div>
        <div class="wotd-loading">Couldn't reach the word-of-the-day service right now, try again later.</div>
      </div>`;
  }
  return `
    <div class="card wotd-card" id="wotd-card">
      <div class="wotd-head"><ion-icon name="calendar-outline"></ion-icon> Japanese Word of the Day</div>
      <div class="wotd-main">
        <div class="wotd-word">
          <span class="wotd-kanji">${escHtml(d.word)}</span>
          <button class="btn icon-btn" id="wotd-speak" title="Listen"><ion-icon name="volume-high-outline"></ion-icon></button>
        </div>
        <div class="wotd-kana">${escHtml(d.kana)}${d.romaji ? ` <span class="wotd-romaji">(${escHtml(d.romaji)})</span>` : ''}</div>
        <div class="wotd-eng">${escHtml(d.english)}${d.pos ? ` <span class="wotd-pos">${escHtml(d.pos)}</span>` : ''}</div>
      </div>
      ${d.example ? `
        <div class="wotd-example">
          <div class="wotd-ex-jp">
            <span>${escHtml(d.example.jp)}</span>
            ${d.example.audio ? `<button class="btn icon-btn" id="wotd-ex-speak" title="Listen"><ion-icon name="volume-high-outline"></ion-icon></button>` : ''}
          </div>
          <div class="wotd-ex-kana">${escHtml(d.example.kana)}</div>
          <div class="wotd-ex-en">${escHtml(d.example.en)}</div>
        </div>` : ''}
    </div>`;
}

async function mountWordOfTheDay() {
  const mount = document.getElementById('wotd-mount');
  if (!mount) return;
  mount.innerHTML = wotdSkeletonHtml();
  const data = await fetchWordOfTheDay();
  if (!document.getElementById('wotd-mount')) return;
  mount.innerHTML = wotdContentHtml(data);
  const speakBtn = document.getElementById('wotd-speak');
  if (speakBtn && data) speakBtn.onclick = () => speakWithBtn(data.audio || data.word, speakBtn);
  const exBtn = document.getElementById('wotd-ex-speak');
  if (exBtn && data?.example) exBtn.onclick = () => speakWithBtn(data.example.audio || data.example.jp, exBtn);
}
