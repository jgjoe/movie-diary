import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'android/']),
  { files: ['test/**/*.js'], languageOptions: { globals: globals.node } },
  {
    files: ['src/recommendation/recommendation.worker.js', 'functions/**/*.js'],
    languageOptions: { globals: globals.worker },
  },
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {},
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^(?:[A-Z_]|motion$)' }],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    ignores: ['**/*.worker.js'],
    languageOptions: { globals: globals.browser },
  },
  { files: ['*.js'], languageOptions: { globals: globals.node } },
])
