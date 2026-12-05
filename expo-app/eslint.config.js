// https://docs.expo.dev/guides/using-eslint/
// Expo's own SDK 57 template (eslint-config-expo/flat), unchanged rules.
// Phase 0 (D-066): lint REPORTS only — it is not yet a CI gate, so existing
// findings are recorded in docs/CODE_QUALITY_PLAN.md instead of being
// "fixed" in bulk under a no-behaviour-change phase.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'web-build/*', '.expo/*', 'scripts/*'],
  },
]);
