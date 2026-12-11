#!/usr/bin/env node
const http = require('http');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const PORT = 3000;

function json(res, data) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data, null, 2));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathName = url.pathname;

  if (pathName === '/headers') {
    json(res, {
      headers: req.headers,
      method: req.method,
      url: req.url,
      httpVersion: req.httpVersion,
    });
  } else if (pathName === '/headers/set') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Powered-By', 'Node.js');
    res.setHeader('X-Group', GROUP);
    res.setHeader('Cache-Control', 'no-cache');
    res.end(`<h1>Заголовки установлены</h1><p>Студент: ${FIO}</p><p>Группа: ${GROUP}</p>`);
  } else if (pathName === '/headers/check') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Group', GROUP);
    json(res, {
      hasContentType: res.hasHeader('Content-Type'),
      hasXGroup: res.hasHeader('X-Group'),
      hasUnknown: res.hasHeader('X-Unknown'),
    });
  } else if (pathName === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Group', GROUP);
    res.end(`<h1>Лабораторная работа №20</h1>
<p>Студент: ${FIO}</p>
<p>Группа: ${GROUP}</p>
<p>Вариант: ${VARIANT}</p>
<ul>
  <li>GET /headers</li>
  <li>GET /headers/set</li>
  <li>GET /headers/check</li>
</ul>`);
  } else {
    res.statusCode = 404;
    json(res, { error: 'Маршрут не найден', status: 404 });
  }

  const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log(`[${time}] ${req.method} ${req.url} ${res.statusCode}`);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
});
