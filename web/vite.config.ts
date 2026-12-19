import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'ब्लैंकेट रन · Blanket Run',
        short_name: 'Blanket Run',
        description: 'सर्दी की सबसे ठंडी रातों में दिल्ली के रैन बसेरों तक कंबल। Winter relief to Delhi shelters, Hindi first, works offline.',
        id: '/',
        categories: ['social', 'utilities'],
        orientation: 'portrait',
        shortcuts: [
          { name: 'स्वयंसेवक', short_name: 'स्वयंसेवक', description: 'Volunteer: pick up and deliver', url: '/#/volunteer', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'मदद चाहिए', short_name: 'मदद', description: 'Help: nearby shelter and helplines', url: '/#/help', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
        lang: 'hi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#0B1220',
        theme_color: '#0B1220',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // App shell, routes, safety cards and the shelter list are precached; the map tiles are not.
        // Shelter, nearby and collection-point data are bundled JSON inside the JS chunks, so precaching the
        // chunks and the Hind / Plex fonts is what makes them open with no network.
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        importScripts: ['sw-extra.js'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Live board, snapshots and nearby reads: show the last good answer when the network is gone.
            urlPattern: ({ request, url }) => request.method === 'GET' && request.destination === '' && /\/(board|snapshots?|clusters|needs|nearby|shelters|points)(\/|$|\?)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'br-api-reads', networkTimeoutSeconds: 4, expiration: { maxEntries: 60, maxAgeSeconds: 24 * 3600 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'tile.openstreetmap.org',
            handler: 'CacheFirst',
            options: { cacheName: 'osm-tiles', expiration: { maxEntries: 300, maxAgeSeconds: 7 * 24 * 3600 } },
          },
        ],
      },
    }),
  ],
  server: { port: 5173 },
  build: { target: 'es2022', sourcemap: false },
});
