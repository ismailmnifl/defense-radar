import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { CONTENT_SECURITY_POLICY } from './src/lib/security.ts'

/**
 * Inject the CSP meta tag into the production HTML only: Vite's dev client
 * (inline scripts, websockets) is not meant to run under the strict policy.
 */
function injectContentSecurityPolicy(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: CONTENT_SECURITY_POLICY,
          },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

export default defineConfig(() => {
  // Sub-path deployments (GitHub Pages) set BASE_URL=/repo-name/.
  const base = process.env.BASE_URL ?? '/'

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      injectContentSecurityPolicy(),
      VitePWA({
        registerType: 'prompt',
        // Registration is handled by useRegisterSW (update toast).
        injectRegister: null,
        includeAssets: ['favicon.svg', 'icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'AEGIS // Defense & Economy Intelligence',
          short_name: 'AEGIS Intel',
          description:
            'Military procurement, equipment ratings, and defense economy tracker.',
          theme_color: '#070b12',
          background_color: '#070b12',
          display: 'standalone',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: 'icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
          // Respect the deployment base path (defaults to /index.html).
          navigateFallback: `${base}index.html`,
          runtimeCaching: [
            {
              // Pipeline JSON: manifest, country dossiers, radar, equipment index.
              // Kept out of the precache because the equipment index is ~5 MB.
              urlPattern: /\/data\/.*\.json$/,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'aegis-data',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 7 * 24 * 60 * 60,
                },
              },
            },
            {
              // Wikimedia equipment imagery.
              urlPattern: /^https:\/\/upload\.wikimedia\.org\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'wikimedia-images',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 30 * 24 * 60 * 60,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Other remote thumbnails (RSS publisher images).
              urlPattern: /^https:\/\/.+\.(?:png|jpe?g|webp|avif)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'remote-images',
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 14 * 24 * 60 * 60,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
  }
})
