// Local-dev-only static file server for storage/app/public. The reason
// this exists: PHP's built-in `php -S` dev server can't fork/thread on
// Windows (no pcntl), so it handles one request at a time — fine for a
// handful of API calls, but a page with 20+ images queues them all
// serially and can take 15-20s to finish. Node's http server handles many
// concurrent connections natively, so routing image traffic through this
// instead keeps PHP free to handle only the API calls.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, 'storage', 'app', 'public');
const PORT = 8001;

const MIME = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

http
  .createServer((req, res) => {
    const decoded = decodeURIComponent(req.url.split('?')[0]);
    const filePath = path.normalize(path.join(ROOT, decoded));

    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const baseHeaders = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000',
        'Access-Control-Allow-Origin': '*',
        'Accept-Ranges': 'bytes',
      };

      // <video>/<audio> need real 206 Partial Content responses to probe
      // and seek — without this, Chromium rejects the source outright
      // (MEDIA_ERR_SRC_NOT_SUPPORTED) instead of just downloading it whole,
      // even though the file itself is perfectly fine. Images never hit
      // this path since <img> never sends a Range header.
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        const start = match && match[1] ? parseInt(match[1], 10) : 0;
        const end = match && match[2] ? parseInt(match[2], 10) : stats.size - 1;

        if (!match || start > end || end >= stats.size) {
          res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
          res.end();
          return;
        }

        res.writeHead(206, {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${stats.size}`,
          'Content-Length': end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }

      res.writeHead(200, { ...baseHeaders, 'Content-Length': stats.size });
      fs.createReadStream(filePath).pipe(res);
    });
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Static asset server serving ${ROOT} on http://127.0.0.1:${PORT}`);
  });
