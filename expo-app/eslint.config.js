// https://docs.expo.dev/guides/using-eslint/
// Expo's own SDK 57 template (eslint-config-expo/flat). Since D-111 lint is a
// CI gate: zero errors and zero warnings.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'web-build/*', '.expo/*', 'scripts/*'],
  },
  {
    // Jest: `require()` inside a test loads a module after its jest.mock()
    // (mocks are hoisted above imports), and type-only plus value imports of
    // one module are kept apart for readability.
    files: ['__tests__/**'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'import/no-duplicates': 'off',
    },
  },
]);
