// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    // Legacy files not imported anywhere; deleted in roadmap P1-03.
    ignores: ['dist/*', 'android/*', 'ios/*', 'native/*', '.expo/*', 'coverage/*', 'src/screens/**', 'src/flows/*Flow.tsx', 'src/flows/good/Shell.tsx', 'src/flows/good/Services.tsx', 'src/flows/good/Taxi.tsx', 'src/flows/good/Auth.tsx', 'src/navigation/TabNavigator.tsx', 'src/hooks/useLocation.ts'],
  },
  {
    rules: {
      // HTML-only concern; apostrophes in React Native <Text> render as-is.
      'react/no-unescaped-entities': 'off',
      // TypeScript already checks namespace members (and sees enums the plugin misses).
      'import/namespace': 'off',
    },
  },
  {
    files: ['jest.setup.js'],
    languageOptions: { globals: { jest: 'readonly' } },
  },
])
