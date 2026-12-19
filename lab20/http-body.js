#!/usr/bin/env node
const http = require('http');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const PORT = 3000;
const MAX_BODY = 1024 * 1024;

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const err = new Error('Payload Too Large');
        err.statusCode = 413;
        reject(err);
        req.pause();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const type = req.headers['content-type'] || '';

  try {
    if (req.method === 'POST' && url.pathname === '/echo') {
      const body = await readBody(req, MAX_BODY);
      console.log(`Размер тела: ${body.length} байт`);
      if (type.includes('application/json')) {
        const data = JSON.parse(body.toString('utf8') || '{}');
        data.group = GROUP;
        json(res, 200, data);
      } else {
        res.writeHead(200, { 'Content-Type': type || 'text/plain; charset=utf-8' });
        res.end(body);
      }
    } else if (req.method === 'POST' && url.pathname === '/form') {
      const body = await readBody(req, MAX_BODY);
      console.log(`Размер формы: ${body.length} байт`);
      const data = Object.fromEntries(new URLSearchParams(body.toString('utf8')).entries());
      json(res, 200, data);
    } else if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h1>Лабораторная работа №20</h1>
<p>Студент: ${FIO}</p>
<p>Группа: ${GROUP}</p>
<p>Вариант: ${VARIANT}</p>
<ul>
  <li>POST /echo</li>
  <li>POST /form</li>
</ul>`);
    } else {
      json(res, 404, { error: 'Маршрут не найден', status: 404 });
    }
  } catch (err) {
    if (err.statusCode === 413) {
      res.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
      res.end('413 Payload Too Large', () => req.destroy());
      return;
    }
    json(res, 500, { error: 'Ошибка разбора запроса', status: 500 });
  }
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
});
