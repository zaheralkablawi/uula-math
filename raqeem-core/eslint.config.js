// ESLint flat config: correctness rules only (no style rules; the code keeps the engine's compact style).
import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'test/**/*.js', 'scripts/**/*.mjs', 'examples/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // Arabic diacritics (U+064B–065F, U+0670) and kashida are matched on purpose inside character classes
      'no-misleading-character-class': 'off',
    },
  },
];
