import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

// jsdom 沒有的瀏覽器 API
if (typeof window !== 'undefined') {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
  window.HTMLElement.prototype.scrollIntoView ??= () => {}
  afterEach(async () => {
    const { cleanup } = await import('@testing-library/react')
    cleanup()
    // 做到一半的練習不要帶到下一個測試
    const { clearKept } = await import('./lib/keep')
    clearKept()
  })
}
