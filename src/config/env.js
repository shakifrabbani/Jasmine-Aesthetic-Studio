/**
 * Single point of access for environment variables. Nothing else in the
 * app should read `import.meta.env` directly — that keeps env var names
 * and their fallbacks in one auditable place.
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
}
