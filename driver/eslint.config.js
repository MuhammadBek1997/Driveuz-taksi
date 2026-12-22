// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    // Legacy files not imported anywhere; deleted in roadmap P1-03.
    ignores: ['dist/*', 'android/*', 'ios/*', 'native/*', '.expo/*', 'coverage/*', 'src/screens/**', 'src/flows/*Flow.tsx'],
  },
  {
    rules: {
      // HTML-only concern; apostrophes in React Native <Text> render as-is.
      'react/no-unescaped-entities': 'off',
    },
  },
  {
    files: ['jest.setup.js'],
    languageOptions: { globals: { jest: 'readonly' } },
  },
])
