import { defineConfig } from '@playwright/test'
import base from './playwright.config'
const baseURL = process.env.BAS_OFFLINE_URL
if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL) || !process.env.BAS_ASSETS)
  throw Error('Use npm run test:offline')
export default defineConfig({
  ...base,
  testIgnore: [],
  webServer: undefined,
  testMatch: '**/{e2e,privacy,security,offline}/*.spec.ts',
  use: { ...base.use, baseURL, trace: 'off', serviceWorkers: 'block' },
})
