import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // This app's root is the repo root, so Vite's dev watcher would other-
    // wise recurse into the sibling apps — backend/vendor alone is tens of
    // thousands of PHP files and blows past Windows' ReadDirectoryChangesW
    // limits, crashing the dev server on boot with an "UNKNOWN: watch" error.
    // None of these dirs are part of this app's source.
    watch: {
      ignored: [
        '**/backend/**',
        '**/admin-panel/**',
        '**/desktop-app/**',
        '**/dist/**',
        '**/deploy-ready/**',
      ],
    },
    // Pinned (strictPort) for the same reason admin-panel/vite.config.js
    // pins 5174: the backend's CORS allow-list and this file's own
    // /admin-panel proxy target both hardcode exact ports. Without
    // strictPort, Vite silently falls back to the next free port (5175,
    // 5176, ...) whenever 5173 is already taken by a leftover dev server —
    // which then can't reach the API at all (CORS rejects an origin it
    // doesn't recognize) with no obvious error, just broken-looking pages.
    // Failing loudly here instead of drifting ports is the actual fix.
    port: 5173,
    strictPort: true,
    // Reverse-proxies the admin panel's own dev server (a separate Vite
    // instance, ../admin-panel) under this path — both apps then run on one
    // origin/port (this one) for local dev, instead of two different ports.
    // ws:true also forwards the admin panel's HMR websocket through here.
    // The admin panel's vite.config.js sets `base: '/admin-panel/'` and its
    // router a matching `basename`, so its own asset/route paths already
    // carry this prefix — nothing is rewritten here.
    proxy: {
      '/admin-panel': {
        target: 'http://localhost:5174',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
