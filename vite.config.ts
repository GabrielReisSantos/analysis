import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { productionCsp } from './src/security/policy.ts'
import pkg from './package.json' with { type: 'json' }
export default defineConfig({
  base: '/',
  define: { __VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    {
      name: 'production-csp',
      apply: 'build',
      transformIndexHtml() {
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: productionCsp },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  ],
  build: { outDir: 'dist', assetsInlineLimit: 0 },
})
