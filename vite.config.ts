import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globIgnores: ['**/audio/**', '**/data/**'],
        runtimeCaching: [
          {
            urlPattern: /\/audio\/.*\.(mp3|opus|ogg|wav)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'devtoeic-audio',
              // 播放器會用分段方式要求音檔,沒開這個的話離線播不出來
              rangeRequests: true,
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/data\/.*\.json$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'devtoeic-data',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/images\/part1\/.*\.svg$/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'devtoeic-images', expiration: { maxEntries: 100 } },
          },
        ],
      },
      manifest: {
        name: 'DevTOEIC',
        short_name: 'DevTOEIC',
        description: '工程師專屬多益與外派英語學習',
        theme_color: '#FDF6E3',
        background_color: '#FDF6E3',
        lang: 'zh-Hant',
        display: 'standalone',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  test: {
    // 元件測試檔首以 `// @vitest-environment jsdom` 切換環境
    environment: 'node',
    setupFiles: ['./src/test-setup.ts'],
  },
})
