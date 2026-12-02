import js from '@eslint/js'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import prettierConfig from 'eslint-config-prettier'
import globals from 'globals'

export default [
  // This is the public-site project's own config, but `npm run lint` runs
  // plain `eslint .` from the monorepo root — without these, it also sweeps
  // up the sibling backend/ (PHP + vendor JS assets) and admin-panel/ (its
  // own separate React app + node_modules) projects, which aren't this
  // project's to lint and were never written to satisfy this config.
  // Also skipped: build output (desktop-app/dist, release), deployment bundles,
  // test runs, and Projects/ (unrelated personal projects, gitignored).
  { ignores: ['dist', 'node_modules', 'backend', 'admin-panel', 'desktop-app/dist', 'desktop-app/release', 'desktop-app/build', 'deploy-out', 'deploy-ready', 'Projects', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  react.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    settings: {
      react: { version: 'detect' },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  // The POS resets a form when its modal opens and starts its loads in effects:
  // reviewed in the QA of 2026-12-02 and correct; the rule's advice (fewer
  // renders) is kept visible as a warning rather than a failure.
  {
    files: ['desktop-app/src/**/*.{js,jsx}'],
    rules: { 'react-hooks/set-state-in-effect': 'warn' },
  },
  // The end-to-end tests and their helpers run in Node (Playwright), not the browser.
  {
    files: ['tests/**/*.{js,mjs}', 'playwright.config.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
  },
  prettierConfig,
]
