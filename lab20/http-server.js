#!/usr/bin/env node
const http = require('http');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const PORT = 3000;

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>${title}</title></head>
<body>
  <h1>=== ${title} ===</h1>
  ${body}
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page('Лабораторная работа №20', `<p>Группа: ${GROUP}</p><p>Студент: ${FIO}</p><p>Метод: ${req.method}</p><p>URL: ${req.url}</p>`));
  } else if (req.url === '/about') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page('О студенте', `<p>Студент: ${FIO}</p><p>Группа: ${GROUP}</p><p>Вариант: ${VARIANT}</p>`));
  } else {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page('404 Not Found', `<p>Путь ${req.url} не найден</p>`));
  }

  const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log(`[${time}] ${req.method} ${req.url} ${res.statusCode}`);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
});
