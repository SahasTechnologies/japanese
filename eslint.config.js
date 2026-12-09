import js from '@eslint/js';
import globals from 'globals';

// Files use `import ... with { type: 'json' }`, so ES2025 syntax is required.
const modern = { ecmaVersion: 'latest', sourceType: 'module' };

export default [
  { ignores: ['dist/**', 'node_modules/**', 'public/**'] },
  js.configs.recommended,
  {
    // Empty catch blocks are deliberate: browser APIs (speechSynthesis,
    // localStorage, audio.play) throw in private mode or when unsupported.
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
  {
    files: ['src/**/*.js'],
    languageOptions: { ...modern, globals: { ...globals.browser } },
  },
  {
    files: ['functions/**/*.js'],
    languageOptions: { ...modern, globals: { ...globals.worker, ...globals.serviceworker } },
  },
  {
    files: ['scripts/**/*.js', 'vite.config.js'],
    languageOptions: { ...modern, globals: { ...globals.node } },
  },
  {
    // tests run under Vitest in Node, and the quiz test uses jsdom globals
    files: ['tests/**/*.js'],
    languageOptions: { ...modern, globals: { ...globals.node, ...globals.browser } },
  },
];
