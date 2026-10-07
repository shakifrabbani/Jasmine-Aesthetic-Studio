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
  // Relative asset paths — the production build is loaded by Electron via
  // file://, which has no concept of a site root the way a web server does.
  base: './',
  server: {
    // Pinned (strictPort), same reasoning as the other two apps' vite
    // configs: electron/main.js hardcodes this port in dev, and the
    // backend's CORS_ALLOWED_ORIGINS hardcodes it too.
    port: 5175,
    strictPort: true,
  },
})
