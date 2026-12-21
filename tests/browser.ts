import { test as base, expect } from '@playwright/test'
import { permitted } from './privacy/allowed'
export { expect, type Page, type TestInfo } from '@playwright/test'

// Apply to every workflow in the extracted edition, including the original regressions.
export const test = base.extend<{ isolation: void }>({
  isolation: [
    async ({ context, baseURL, browserName }, use) => {
      if (!process.env.BAS_OFFLINE_URL) return use()
      const failures: string[] = []
      context.on('request', (req) => {
        if (!permitted(req, baseURL, browserName)) failures.push(req.resourceType())
      })
      context.on('page', (p) => p.on('websocket', () => failures.push('websocket')))
      await context.routeWebSocket('**/*', (ws) => {
        failures.push('socket attempt')
        ws.close()
      })
      await context.route('**/*', (route) => {
        if (permitted(route.request(), baseURL, browserName)) return route.continue()
        failures.push('blocked request')
        return route.abort()
      })
      await use()
      expect(failures).toEqual([])
    },
    { auto: true },
  ],
})
