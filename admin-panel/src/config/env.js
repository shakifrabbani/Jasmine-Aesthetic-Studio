/**
 * Single point of access for environment variables. Nothing else in the
 * app should read `import.meta.env` directly — that keeps env var names
 * and their fallbacks in one auditable place.
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1',
  appName: import.meta.env.VITE_APP_NAME ?? 'Jasmine Aesthetic Studio Admin',
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
}
