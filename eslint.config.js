import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] },
  },
  {
    files: ['public/**/*.js'],
    languageOptions: { globals: { document: 'readonly', location: 'readonly', window: 'readonly' } },
  },
  {
    files: ['tests/**/*.mjs'],
    languageOptions: { globals: { process: 'readonly', Buffer: 'readonly', URL: 'readonly', console: 'readonly',
      fetch: 'readonly', setTimeout: 'readonly', document: 'readonly', window: 'readonly', FormData: 'readonly',
      Blob: 'readonly', URLSearchParams: 'readonly' } },
  },
];
