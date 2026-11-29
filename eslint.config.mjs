import base from '@the-parent-app/config/eslint';
import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';

// Default-deny boundary (product-principles.md §3): consumer (child) surfaces
// must never import curator-only packages - discovery, suggestions, ranking,
// packs. Enforced mechanically; the build fails if a consumer reaches for them.
const CURATOR_ONLY = [
  '@the-parent-app/youtube-curator',
  '@the-parent-app/suggestions',
  '@the-parent-app/packs',
];

export default [
  ...base,
  ...svelte.configs['flat/recommended'],
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
    },
  },
  {
    files: ['apps/child*/**', 'apps/kid-launcher/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: CURATOR_ONLY.flatMap((pkg) => [pkg, `${pkg}/**`]),
              message:
                'Default-deny boundary: consumer apps must not import curator-only packages (discovery/suggestions/packs). See .agents/rules/product-principles.md §3.',
            },
          ],
        },
      ],
    },
  },
];
