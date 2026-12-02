// Serves a production build as the live server (Apache with the project's
// .htaccess) does: a folder without its trailing slash is redirected to it,
// real files are sent with their type, and any other path gets index.html so
// the app's own router shows the page.
//   node tests/support/serve-build.mjs <build dir> <port> [base path, e.g. /admin-panel]
import { createReadStream, existsSync, statSync } from 'node:fs'
import http from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

const [dir, port, rawBase = '/'] = process.argv.slice(2)
const root = resolve(dir)
const base = rawBase.replace(/\/$/, '')
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4',
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    if (base && url.pathname === base) return res.writeHead(301, { Location: `${base}/${url.search}` }).end()
    if (base && !url.pathname.startsWith(`${base}/`)) return res.writeHead(404).end()
    const rel = decodeURIComponent(url.pathname.slice(base.length))
    let file = normalize(join(root, rel))
    if (!file.startsWith(root)) return res.writeHead(403).end()
    if (!existsSync(file) || statSync(file).isDirectory()) file = existsSync(join(file, 'index.html')) && rel.endsWith('/') ? join(file, 'index.html') : join(root, 'index.html')
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' })
    createReadStream(file).pipe(res)
  })
  .listen(Number(port), '127.0.0.1', () => console.log(`serving ${root} at http://127.0.0.1:${port}${base}/`))
