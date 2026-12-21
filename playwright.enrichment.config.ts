import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testMatch: '**/enrichment/*.spec.ts',
  use: { ...base.use, serviceWorkers: 'block', trace: 'off' },
  webServer: {
    command:
      'npm run preview -- --mode enrichment --outDir dist-enrichment --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
  },
})
