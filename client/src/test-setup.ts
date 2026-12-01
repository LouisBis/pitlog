import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './mocks/server'

// jsdom has no ResizeObserver — Radix UI primitives (e.g. Switch) use it to measure themselves.
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  // RTL's auto-cleanup only self-registers when a global `afterEach` exists
  // (vitest.config.ts doesn't set test.globals, so it doesn't) — call it explicitly.
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())
