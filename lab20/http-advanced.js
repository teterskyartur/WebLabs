#!/usr/bin/env node
const http = require('http');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const selfsigned = require('selfsigned');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const HTTP_PORT = 3000;
const HTTPS_PORT = 3443;
const CACHE_TTL = 60 * 1000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const LOG_FILE = path.join(__dirname, 'access.log');
const STREAM_FILE = path.join(os.tmpdir(), 'lab20-stream.bin');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

const metrics = { total: 0, byMethod: {}, byStatus: {}, startedAt: Date.now() };
const cache = new Map();
const stack = [];

function use(mw) {
  stack.push(mw);
}

function logRequest(method, url, status) {
  const line = `[${new Date().toISOString().replace('T', ' ').slice(0, 19)}] [${GROUP}] ${method} ${url} ${status}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, `${line}\n`);
}

function ensureStreamFile() {
  if (!fs.existsSync(STREAM_FILE)) {
    const chunk = Buffer.alloc(1024 * 1024, 65);
    fs.writeFileSync(STREAM_FILE, Buffer.concat([chunk, chunk]));
  }
  return STREAM_FILE;
}

function sendStatic(req, res, rawPath) {
  const relative = decodeURIComponent(rawPath.replace('/static/', ''));
  const filePath = path.join(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const data = fs.readFileSync(filePath);
  const etag = `"${crypto.createHash('md5').update(data).digest('hex')}"`;
  res.setHeader('Content-Type', MIME[path.extname(filePath)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'max-age=60');
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304;
    res.end();
    return;
  }
  res.end(data);
}

function sendStream(res) {
  res.setHeader('Content-Type', 'application/octet-stream');
  fs.createReadStream(ensureStreamFile()).pipe(res);
}

function sendData(res) {
  const hit = cache.get('data');
  if (hit && Date.now() - hit.time < CACHE_TTL) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'max-age=60');
    res.end(JSON.stringify(hit.data));
    return;
  }
  const data = { group: GROUP, student: FIO, variant: VARIANT, value: Math.floor(Math.random() * 1000) };
  cache.set('data', { time: Date.now(), data });
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('Cache-Control', 'max-age=60');
  res.end(JSON.stringify(data, null, 2));
}

use((req, res, next) => {
  metrics.total += 1;
  metrics.byMethod[req.method] = (metrics.byMethod[req.method] || 0) + 1;
  res.setHeader('X-Group', GROUP);
  res.on('finish', () => {
    metrics.byStatus[res.statusCode] = (metrics.byStatus[res.statusCode] || 0) + 1;
    logRequest(req.method, req.url, res.statusCode);
  });
  next();
});

use((req, res, next) => {
  const rawPath = req.url.split('?')[0];
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (rawPath.startsWith('/static/')) {
    sendStatic(req, res, rawPath);
  } else if (url.pathname === '/stream') {
    sendStream(res);
  } else if (url.pathname === '/api/data') {
    sendData(res);
  } else if (url.pathname === '/metrics') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({
      group: GROUP,
      total: metrics.total,
      byMethod: metrics.byMethod,
      byStatus: metrics.byStatus,
      uptime: Math.floor((Date.now() - metrics.startedAt) / 1000),
    }, null, 2));
  } else if (url.pathname === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<h1>Лабораторная работа №20</h1>
<p>Студент: ${FIO}</p>
<p>Группа: ${GROUP}</p>
<p>Вариант: ${VARIANT}</p>
<ul>
  <li>GET /static/index.html</li>
  <li>GET /stream</li>
  <li>GET /api/data</li>
  <li>GET /metrics</li>
</ul>`);
  } else {
    next();
  }
});

use((req, res) => {
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Маршрут не найден', status: 404 }));
});

function handle(req, res) {
  let index = 0;
  const next = (err) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Внутренняя ошибка', status: 500 }));
      return;
    }
    const mw = stack[index];
    index += 1;
    if (mw) mw(req, res, next);
  };
  next();
}

const pems = selfsigned.generate([{ name: 'commonName', value: 'localhost' }], { days: 365, keySize: 2048, algorithm: 'sha256' });

const httpServer = http.createServer(handle);
const httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, (req, res) => {
  res.setHeader('X-Group', GROUP);
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<h1>=== HTTPS работает! ===</h1><p>Студент: ${FIO}</p><p>Группа: ${GROUP}</p>`);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
});

httpServer.on('error', (err) => console.error(`Ошибка HTTP-сервера: ${err.message}`));
httpServer.on('clientError', (err, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

process.on('SIGINT', () => {
  console.log('\nЗавершение работы сервера...');
  httpServer.close();
  httpsServer.close();
  if (fs.existsSync(STREAM_FILE)) fs.unlinkSync(STREAM_FILE);
  process.exit(0);
});

httpServer.listen(HTTP_PORT, () => {
  console.log(`[INFO] HTTP-сервер запущен на порту ${HTTP_PORT}`);
  console.log(`[INFO] Группа: ${GROUP}`);
});
httpsServer.listen(HTTPS_PORT, () => {
  console.log(`[INFO] HTTPS-сервер запущен на порту ${HTTPS_PORT}`);
  console.log(`[INFO] Студент: ${FIO}, вариант ${VARIANT}`);
});
