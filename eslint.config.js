// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['src/features/**/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/application/**',
                '**/infrastructure/**',
                '**/presentation/**',
                'firebase',
                'firebase/*',
                '@firebase/*',
                '@/shared/firebase/**',
              ],
              message: 'Domain code must not depend on outer layers or Firebase.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/features/**/application/**/*.{ts,tsx}',
      'src/features/**/presentation/**/*.{ts,tsx}',
      'src/shared/contexts/**/*.{ts,tsx}',
      'src/app/**/*.{ts,tsx}',
    ],
    ignores: ['src/app/_layout.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/infrastructure/**',
                'firebase',
                'firebase/*',
                '@firebase/*',
                '@/shared/firebase/**',
              ],
              message:
                'Application and presentation code must use ports, not Firebase adapters.',
            },
          ],
        },
      ],
    },
  },
  {
    ignores: ['dist/*'],
  },
]);
