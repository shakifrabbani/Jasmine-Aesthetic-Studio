// Starts the Laravel API for the end-to-end tests (Playwright's webServer).
//
// 1. Builds a throwaway SQLite database under test-results/.e2e/ from the
//    migrations and seeders (demo data on), then adds the test accounts
//    (tests/support/seed-e2e.php). The live database is never touched: the
//    connection is forced to that one SQLite file.
// 2. Serves the uploaded files (storage/app/public) on their own port, with
//    byte ranges so videos stream as on the real server.
// 3. Runs a few `php -S` workers behind a small balancer, since PHP's
//    built-in server answers one request at a time and the admin panel sends
//    several at once.
//
// It runs like production (APP_ENV=production, APP_DEBUG=false, file cache so
// the API's rate limits apply); errors are logged to test-results/.e2e/storage/logs.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { extname, join, normalize } from 'node:path'
import { PASSWORD, PORTS, ROOT, URLS, WORK } from './config.mjs'

const BACKEND = join(ROOT, 'backend')
const DB = join(WORK, 'e2e.sqlite')
const STORAGE = join(WORK, 'storage')
const WORKERS = 4

rmSync(WORK, { recursive: true, force: true })
for (const dir of ['app/public', 'framework/cache/data', 'framework/sessions', 'framework/views', 'logs']) mkdirSync(join(STORAGE, dir), { recursive: true })
writeFileSync(DB, '')

const env = {
  ...process.env,
  APP_ENV: 'production',
  APP_DEBUG: 'false',
  APP_KEY: `base64:${randomBytes(32).toString('base64')}`,
  APP_URL: URLS.api.replace(/\/api\/v1$/, ''),
  LOG_LEVEL: 'debug',
  // As live (and as the browser in playwright.config.js): times are Pakistan's.
  APP_TIMEZONE: 'Asia/Karachi',
  TZ: 'Asia/Karachi',
  LARAVEL_STORAGE_PATH: STORAGE,
  DB_CONNECTION: 'sqlite',
  DB_DATABASE: DB,
  DB_URL: '',
  CACHE_STORE: 'file',
  SESSION_DRIVER: 'array',
  QUEUE_CONNECTION: 'sync',
  MAIL_MAILER: 'log',
  PUBLIC_DISK_URL: URLS.storage,
  FRONTEND_URL: URLS.site,
  ADMIN_FRONTEND_URL: URLS.admin,
  CORS_ALLOWED_ORIGINS: [URLS.site, URLS.pos, URLS.admin.replace(/\/admin-panel$/, '')].join(','),
  SEED_DEMO_DATA: 'true',
  SEED_ADMIN_EMAIL: 'e2e.owner@example.test',
  SEED_ADMIN_PASSWORD: PASSWORD,
  SEED_BRANCH_ADMIN_DOMAIN: 'e2e.example.test',
  SEED_BRANCH_ADMIN_PASSWORD: PASSWORD,
  SEED_POS_PASSWORD: PASSWORD,
  E2E_PASSWORD: PASSWORD,
}
const artisan = (...args) => execFileSync('php', ['-d', 'variables_order=EGPCS', '-d', 'memory_limit=1G', 'artisan', ...args], { cwd: BACKEND, env, stdio: ['ignore', 'pipe', 'inherit'] }).toString()

console.log('[e2e api] building the throwaway database…')
artisan('migrate:fresh', '--seed', '--force')
console.log(artisan('tinker', `--execute=require '${join(ROOT, 'tests', 'support', 'seed-e2e.php').replaceAll('\\', '/')}';`).trim())
// Several workers write to one SQLite file: WAL lets readers carry on while one writes.
execFileSync('php', ['-r', `$p = new PDO('sqlite:${DB.replaceAll('\\', '/')}'); echo $p->query('PRAGMA journal_mode=WAL')->fetchColumn(), PHP_EOL;`])
writeFileSync(join(WORK, 'routes.json'), artisan('route:list', '--json', '--path=api'))
artisan('config:clear')

// Uploaded files, as public_html/backend/storage serves them on the live site.
const TYPES = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.pdf': 'application/pdf' }
const publicDir = join(STORAGE, 'app', 'public')
http
  .createServer((req, res) => {
    const path = normalize(join(publicDir, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
    if (!path.startsWith(publicDir) || !existsSync(path) || !statSync(path).isFile()) return res.writeHead(404).end()
    const size = statSync(path).size
    const headers = { 'Content-Type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' }
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '')
    if (!range) return res.writeHead(200, { ...headers, 'Content-Length': size }), createReadStream(path).pipe(res)
    const start = range[1] ? Number(range[1]) : size - Number(range[2])
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
    createReadStream(path, { start, end }).pipe(res)
  })
  .listen(PORTS.storage, '127.0.0.1')

// The API: WORKERS × `php -S`, each request to the least busy one.
const router = join(BACKEND, 'vendor', 'laravel', 'framework', 'src', 'Illuminate', 'Foundation', 'resources', 'server.php')
const workers = Array.from({ length: WORKERS }, (_, i) => ({ port: PORTS.api + 10 + i, busy: 0, child: null }))
const start = (w) => {
  w.child = spawn('php', ['-d', 'variables_order=EGPCS', '-d', 'memory_limit=512M', '-d', 'upload_max_filesize=256M', '-d', 'post_max_size=256M', '-S', `127.0.0.1:${w.port}`, router], { cwd: join(BACKEND, 'public'), env, stdio: 'ignore' })
  w.child.on('exit', () => setTimeout(() => start(w), 300))
}
workers.forEach(start)
const stop = () => {
  for (const w of workers) w.child?.removeAllListeners('exit'), w.child?.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.on('exit', () => workers.forEach((w) => w.child?.kill()))
// A browser that leaves a page mid-request resets its connection; that must not stop the API.
process.on('uncaughtException', (e) => console.log(`[e2e api] kept running after: ${e.code ?? ''} ${e.message}`))

http
  .createServer((req, res) => {
    const w = workers.reduce((a, b) => (b.busy < a.busy ? b : a))
    w.busy++
    let done = false
    const finish = () => {
      if (!done) (done = true), (w.busy = Math.max(0, w.busy - 1))
    }
    const up = http.request({ host: '127.0.0.1', port: w.port, method: req.method, path: req.url, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers)
      r.pipe(res)
      r.on('end', finish)
    })
    up.on('error', () => {
      finish()
      if (!res.headersSent) res.writeHead(502)
      res.end()
    })
    res.on('close', finish)
    res.on('error', finish)
    req.on('error', () => up.destroy())
    req.pipe(up)
  })
  .listen(PORTS.api, '127.0.0.1', () => console.log(`[e2e api] ready on ${URLS.api}`))
