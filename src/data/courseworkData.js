import courseworkIndex from './coursework-index.json' with { type: 'json' };

// No `with { type: 'json' }` here: Vite compiles these JSON files to JS modules
// and serves them as `text/javascript`, which the browser rejects for a JSON
// module import. The bundler turns each unit into its own lazy chunk anyway.
const unitLoaders = {
  1: () => import('./coursework/unit-1.json'),
  2: () => import('./coursework/unit-2.json'),
  3: () => import('./coursework/unit-3.json'),
  4: () => import('./coursework/unit-4.json'),
  5: () => import('./coursework/unit-5.json'),
  6: () => import('./coursework/unit-6.json'),
  7: () => import('./coursework/unit-7.json'),
  8: () => import('./coursework/unit-8.json'),
  9: () => import('./coursework/unit-9.json'),
  10: () => import('./coursework/unit-10.json'),
  11: () => import('./coursework/unit-11.json'),
  12: () => import('./coursework/unit-12.json'),
};

const loadedUnits = new Map();
const emptyUnit = id => ({ ...courseworkIndex.UNITS.find(unit => unit.id === id), kanji: [], qaSections: [] });

/** Load the detailed content for a single unit only when it is opened. */
export async function loadCourseworkUnit(id) {
  const entry = courseworkIndex.UNITS.find(unit => unit.id === Number(id));
  if (!entry) throw new Error(`Unknown coursework unit: ${id}`);
  if (!entry.hasContent) return emptyUnit(entry.id);
  if (!loadedUnits.has(entry.id)) {
    const load = unitLoaders[entry.id];
    if (!load) throw new Error(`No coursework data is available for ${entry.title}`);
    loadedUnits.set(entry.id, load().then(module => ({ ...entry, ...module.default }))
      .catch(error => {
        loadedUnits.delete(entry.id);
        throw error;
      }));
  }
  return loadedUnits.get(entry.id);
}
