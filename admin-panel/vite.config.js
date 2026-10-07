import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Mounted under a path (not domain root) so the public site's dev server
  // can reverse-proxy it to /admin-panel — both apps then live on one
  // origin/port during local dev. AppProviders.jsx's <BrowserRouter> carries
  // the matching basename. Visiting this server directly still works at
  // http://localhost:5174/admin-panel/.
  base: '/admin-panel/',
  // Pinned (strictPort) because the backend allow-lists this exact origin for
  // CORS and builds password-reset links against it — a silent fallback to
  // 5175 would break both. Also the proxy target the public site's dev
  // server forwards /admin-panel/* to (see ../vite.config.js).
  server: {
    port: 5174,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
