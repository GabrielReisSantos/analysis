import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testIgnore: '**/offline/**',
  testMatch: '**/{e2e,privacy,security,performance}/*.spec.ts',
  workers: 2,
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', testIgnore: '**/performance/**', use: { browserName: 'firefox' } },
    {
      name: 'webkit',
      testIgnore: '**/performance/**',
      use: {
        browserName: 'webkit',
        launchOptions: { executablePath: process.env.BAS_WEBKIT_EXECUTABLE },
      },
    },
  ],
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
  },
})
