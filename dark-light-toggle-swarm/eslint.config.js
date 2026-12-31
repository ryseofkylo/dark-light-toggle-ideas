import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'node_modules', '.cache', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [ts.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    // La lógica no puede depender del navegador ni de Three.js, ni usar azar sin semilla.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '^(?!\\./)', message: 'src/core solo importa de src/core.' }] }],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'performance', 'globalThis', 'crypto', 'self'],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'Sin imports dinámicos en la lógica.' },
        { selector: "MemberExpression[object.name='Date'][property.name='now']", message: 'La hora entra como parámetro.' },
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'La hora entra como parámetro.' },
      ],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'MemberExpression[property.name=/^(skip|only|todo|fixme|fails|fail)$/]', message: 'Ninguna prueba se saltea.' }],
    },
  },
  {
    files: ['tests/e2e/**/*.spec.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { paths: [{ name: '@playwright/test', allowTypeImports: true, message: 'Usar ./fixtures: vigila la consola.' }] }],
    },
  },
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: { console: 'readonly', process: 'readonly', fetch: 'readonly', URL: 'readonly', Buffer: 'readonly' } } },
);
