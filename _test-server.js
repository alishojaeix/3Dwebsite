// Local static server used for end-to-end browser tests.
// Serves the repo over HTTP and stubs /api/order so the frontend can be
// exercised without touching the real email provider.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = process.env.PORT ? Number(process.env.PORT) : 4321;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);

  if (url === '/api/order' && req.method === 'POST') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      let body = {};
      try { body = JSON.parse(raw); } catch (e) {}
      if (body.website) {
        res.statusCode = 200;
        return res.end(JSON.stringify({ ok: true, message: 'stub' }));
      }
      if (!body.name || !body.email || !body.projectId) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ ok: false, message: 'اطلاعات واردشده معتبر نیست.', errors: { email: 'ایمیل معتبر وارد کنید.' } }));
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, message: 'درخواست شما با موفقیت ثبت شد. به‌زودی با شما تماس خواهیم گرفت.' }));
    });
    return;
  }

  const filePath = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.statusCode = 404;
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('test-server listening on http://127.0.0.1:' + PORT);
});
