// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', 'native/*', '.expo/*', 'coverage/*'],
  },
  {
    rules: {
      // HTML-only concern; apostrophes in React Native <Text> render as-is.
      'react/no-unescaped-entities': 'off',
    },
  },
])
