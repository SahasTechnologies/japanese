import './style.css';
import { getState } from './state.js';
import { initSettings } from './settings.js';
import courseworkIndex from './data/coursework-index.json' with { type: 'json' };
/* Only the home screen is in the entry chunk. Every other section is imported
   on demand by the route table below, so opening the app doesn't download the
   KanjiVG stroke data or the reading / listening / mock content first. */
import { renderHome } from './sections/home.js';

const escHtml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const { UNITS } = courseworkIndex;

/* Two-tier navigation. JLPT sub-tabs are split into learning pages and
   testing/practice pages with a divider; Coursework sub-tabs jump straight
   to a unit. */
const JLPT_LEARN = [
  { id: 'kana',    ic: 'あ', label: 'Kana' },
  { id: 'kanji',   ic: '漢', label: 'Kanji' },
  { id: 'vocab',   ic: '語', label: 'Vocabulary' },
  { id: 'grammar', ic: '文', label: 'Grammar' },
  { id: 'writing', ic: '書', label: 'Writing' },
  { id: 'ref',     ic: '本', label: 'Reference' },
];
const JLPT_TEST = [
  { id: 'reading',   ic: '読', label: 'Reading' },
  { id: 'listening', ic: '聴', label: 'Listening' },
  { id: 'srs',       ic: '札', label: 'SRS' },
  { id: 'mock',      ic: '試', label: 'Mock Test' },
  { id: 'placement', ic: '検', label: 'Placement' },
];
/* JLPT N4 sub-tabs. Kana, writing practice, mock test, and placement are
   shared/not yet duplicated for N4, so only the N4-specific pages are listed;
   SRS and Reference route to the same shared pages (they already include N4
   decks / cover both levels). */
const JLPT4_LEARN = [
  { id: 'kanji4',   ic: '漢', label: 'Kanji' },
  { id: 'vocab4',   ic: '語', label: 'Vocabulary' },
  { id: 'grammar4', ic: '文', label: 'Grammar' },
  { id: 'ref',      ic: '本', label: 'Reference' },
];
const JLPT4_TEST = [
  { id: 'reading4',   ic: '読', label: 'Reading' },
  { id: 'listening4', ic: '聴', label: 'Listening' },
  { id: 'srs',        ic: '札', label: 'SRS' },
];
const GROUPS = [
  { id: 'home', ic: '家', label: 'Home' },
  { id: 'jlpt', ic: '日', label: 'JLPT N5' },
  { id: 'jlpt4', ic: '四', label: 'JLPT N4' },
  { id: 'coursework', ic: '級', label: 'Coursework' },
];
const GROUP_OF = {};
JLPT_LEARN.concat(JLPT_TEST).forEach(t => { GROUP_OF[t.id] = 'jlpt'; });
JLPT4_LEARN.concat(JLPT4_TEST).forEach(t => { if (!GROUP_OF[t.id]) GROUP_OF[t.id] = 'jlpt4'; });

let curTab = 'home';
let curUnitId = null; // which coursework unit is open (nav highlight)

/* Each route resolves the render function it needs. Vite turns every dynamic
   import below into its own chunk, fetched the first time that section is
   opened, and precached by the service worker, so switching sections still
   works with no network. */
const routes = {
  home: () => Promise.resolve(() => renderHome(navigateTo)),
  kana: () => import('./sections/kana.js').then(m => m.renderKana),
  kanji: () => import('./sections/kanji.js').then(m => m.renderKanji),
  vocab: () => import('./sections/vocab.js').then(m => m.renderVocab),
  grammar: () => import('./sections/grammar.js').then(m => m.renderGrammar),
  writing: () => import('./sections/writing.js').then(m => m.renderWriting),
  reading: () => import('./sections/reading.js').then(m => m.renderReading),
  listening: () => import('./sections/listening.js').then(m => m.renderListening),
  srs: () => import('./sections/srs.js').then(m => m.renderSrs),
  mock: () => import('./sections/mock.js').then(m => m.renderMock),
  placement: () => import('./sections/placement.js').then(m => () => m.renderPlacement(navigateTo)),
  coursework: () => import('./sections/coursework.js').then(m => () => m.renderCoursework(navigateTo)),
  ref: () => import('./sections/reference.js').then(m => () => m.renderRef(navigateTo)),
  kanji4: () => import('./sections/kanji-n4.js').then(m => m.renderKanji4),
  vocab4: () => import('./sections/vocab-n4.js').then(m => m.renderVocab4),
  grammar4: () => import('./sections/grammar-n4.js').then(m => m.renderGrammar4),
  reading4: () => import('./sections/reading-n4.js').then(m => m.renderReading4),
  listening4: () => import('./sections/listening-n4.js').then(m => m.renderListening4),
};

export function navigateTo(tabId) {
  if (routes[tabId]) {
    curTab = tabId;
    renderNav();
    route();
  }
}

/** Coursework pages call this so the unit switcher highlights the open unit. */
export function setNavUnit(id) {
  if (curUnitId !== id) {
    curUnitId = id;
    renderNav();
  }
}

async function goUnit(id) {
  const { openUnit } = await import('./sections/coursework.js');
  await openUnit(id);
  curTab = 'coursework';
  renderNav();
  route();
}

function renderNav() {
  const nav = document.getElementById('nav');
  const navsub = document.getElementById('navsub');
  if (!nav || !navsub) return;

  nav.innerHTML = '';
  GROUPS.forEach(g => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab' + (curTab === g.id || (g.id === 'jlpt' && GROUP_OF[curTab] === 'jlpt') || (g.id === 'jlpt4' && GROUP_OF[curTab] === 'jlpt4') ? ' on' : '');
    btn.innerHTML = `<span class="ic">${g.ic}</span>${g.label}`;
    btn.onclick = () => {
      if (g.id === 'jlpt') navigateTo('kana');
      else if (g.id === 'jlpt4') navigateTo('kanji4');
      else if (g.id === 'coursework') goUnit(curUnitId || (UNITS[0] && UNITS[0].id) || 1);
      else navigateTo('home');
    };
    nav.appendChild(btn);
  });

  // Secondary row
  navsub.innerHTML = '';
  if (GROUP_OF[curTab] === 'jlpt' || GROUP_OF[curTab] === 'jlpt4') {
    navsub.style.display = '';
    const mk = (t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab sub' + (curTab === t.id ? ' on' : '');
      btn.innerHTML = `<span class="ic">${t.ic}</span>${t.label}`;
      btn.onclick = () => navigateTo(t.id);
      navsub.appendChild(btn);
    };
    const learnTabs = GROUP_OF[curTab] === 'jlpt4' ? JLPT4_LEARN : JLPT_LEARN;
    const testTabs = GROUP_OF[curTab] === 'jlpt4' ? JLPT4_TEST : JLPT_TEST;
    learnTabs.forEach(mk);
    const div = document.createElement('span');
    div.className = 'nav-div';
    div.setAttribute('role', 'separator');
    div.title = 'Practice & testing';
    navsub.appendChild(div);
    testTabs.forEach(mk);
  } else if (curTab === 'coursework') {
    navsub.style.display = '';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'tab sub' + (curUnitId === null ? ' on' : '');
    all.textContent = 'All units';
    all.onclick = async () => {
      const { openUnit } = await import('./sections/coursework.js');
      await openUnit(null);
      curUnitId = null;
      renderNav();
      route();
    };
    navsub.appendChild(all);
    UNITS.forEach(u => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab sub' + (curUnitId === u.id ? ' on' : '');
      btn.innerHTML = `<span class="ic">${u.id}</span>${u.title}`;
      btn.onclick = () => goUnit(u.id);
      navsub.appendChild(btn);
    });
  } else {
    navsub.style.display = 'none';
  }
}

function updateMasteredCount() {
  const P = getState();
  const vals = Object.values(P.best);
  const mastered = vals.reduce((sum, v) => sum + (v >= 80 ? 1 : 0), 0);
  const el = document.getElementById('mastered');
  if (el) el.textContent = mastered;
}

let routeToken = 0;

/**
 * Render the current section, loading its chunk first. A newer navigation wins:
 * if a chunk is still in flight when the person moves on, the slow load is
 * dropped rather than overwriting the page they asked for.
 */
async function route() {
  const token = ++routeToken;
  window.scrollTo({ top: 0, behavior: 'instant' });
  // The landing screen stands on its own: no header or nav rows while it is open.
  document.body.classList.toggle('landing', curTab === 'home');
  renderNav();
  try {
    const load = routes[curTab] || routes.home;
    const render = await load();
    if (token !== routeToken) return;
    render();
  } catch (err) {
    if (token !== routeToken) return;
    console.error(`Could not load the “${curTab}” section`, err);
    const main = document.getElementById('main');
    if (main) {
      main.innerHTML = `
        <div class="sec-title">That section didn’t load</div>
        <div class="sec-sub">${escHtml(err && err.message ? err.message : err)}</div>
        <div class="btnrow" style="justify-content:flex-start"><button class="btn primary" id="route-retry">Try again</button></div>`;
      const retry = document.getElementById('route-retry');
      if (retry) retry.onclick = () => route();
    }
    return;
  }
  updateMasteredCount();
}

const titleBtn = document.getElementById('titleHome');
if (titleBtn) titleBtn.onclick = () => navigateTo('home');

initSettings({ onReset: route });

const searchInput = document.getElementById('searchInput');
if (searchInput) {
  let searchTimer = null;
  let searchIndexPromise = null;
  /** the search tables are their own chunk: load them on the first keystroke */
  const loadSearchIndex = () => (searchIndexPromise ||= import('./utils/searchIndex.js'));

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) {
        route();
        return;
      }
      const main = document.getElementById('main');
      const { searchRecords } = await loadSearchIndex();
      const hits = searchRecords(q);

      main.innerHTML = `
        <div class="sec-title">Search results</div>
        <div class="sec-sub">${hits.length} match${hits.length === 1 ? '' : 'es'} for “${escHtml(q)}”</div>
        <div class="search-results" id="sr"></div>`;
      const sr = document.getElementById('sr');
      if (!hits.length) {
        sr.innerHTML = '<p style="color:var(--ink2);padding:12px">No matches. Try a different keyword.</p>';
      } else {
        hits.slice(0, 80).forEach(h => {
          const el = document.createElement('div');
          el.className = 'search-hit';
          el.innerHTML = `<div class="sh-title">${escHtml(h.title)}</div><div class="sh-meta">${escHtml(h.type)} · ${escHtml(h.meta)}</div>`;
          el.onclick = () => navigateTo(h.to);
          sr.appendChild(el);
        });
      }
    }, 180);
  });
}

window.addEventListener('storage', updateMasteredCount);

route();
