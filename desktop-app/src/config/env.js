/**
 * Every branch's POS talks to the one shared backend. The URL is baked in at
 * build time (VITE_API_URL in .env.production) — the same installer is used
 * at every branch; which branch a till belongs to comes from the Branch
 * Admin who signs in, not from the build.
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1',
  isDev: import.meta.env.DEV,
}
