import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = process.env.VITE_BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: '經典小遊戲大廳 | Classic Game Hub',
        short_name: '經典小遊戲',
        description:
          '支援完整離線遊玩的經典小遊戲大廳（34 款）：QQ 連連看、12 款 MSN 經典、6 款微軟經典、西洋棋、中國象棋、快艇骰子、中國跳棋、俄羅斯方塊、數字華容道、貪食蛇、數織、打磚塊等，24 款支援雙人對戰。',
        theme_color: '#0284c7',
        background_color: '#eef6ff',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        lang: 'zh-Hant',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/^\/__/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
