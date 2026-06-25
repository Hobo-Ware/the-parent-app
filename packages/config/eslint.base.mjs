import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Shared ESLint baseline for the whole workspace. Domain-specific overrides
// (e.g. the default-deny consumer boundary) live in the root eslint.config.mjs.
export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/.vite/**', '**/build/**', '**/coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // TypeScript + svelte-check already catch undefined references; the core
    // rule only produces false positives on browser/runtime globals.
    rules: {
      'no-undef': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    rules: {
      // Honesty about null/undefined - see .agents/rules/code-principles.md.
      '@typescript-eslint/no-non-null-assertion': 'error',
      'prefer-const': 'error',
    },
  },
);
