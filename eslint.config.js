import js from '@eslint/js'
import tseslint from 'typescript-eslint'
export default [
  {
    ignores: [
      'dist/**',
      'dist-enrichment/**',
      'dist-offline/**',
      'release/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
]
