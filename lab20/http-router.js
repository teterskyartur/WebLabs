#!/usr/bin/env node
const http = require('http');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const PORT = 3000;

const students = [
  { id: 1, name: 'Иван', group: '478' },
  { id: 2, name: 'Мария', group: '478' },
];
let nextId = 3;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

const routes = [
  {
    method: 'GET',
    pattern: /^\/api\/students$/,
    handler: (req, res, ctx) => {
      const group = ctx.query.get('group');
      const list = group ? students.filter((s) => s.group === group) : students;
      send(res, 200, list);
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/students\/(\d+)$/,
    handler: (req, res, ctx) => {
      const student = students.find((s) => s.id === Number(ctx.params[0]));
      if (!student) return send(res, 404, { error: 'Студент не найден', status: 404 });
      send(res, 200, student);
    },
  },
  {
    method: 'POST',
    pattern: /^\/api\/students$/,
    handler: async (req, res, ctx) => {
      const body = await readJsonBody(req);
      const student = { id: nextId++, name: body.name || 'Без имени', group: body.group || GROUP };
      students.push(student);
      send(res, 201, student);
    },
  },
  {
    method: 'PUT',
    pattern: /^\/api\/students\/(\d+)$/,
    handler: async (req, res, ctx) => {
      const student = students.find((s) => s.id === Number(ctx.params[0]));
      if (!student) return send(res, 404, { error: 'Студент не найден', status: 404 });
      const body = await readJsonBody(req);
      if (body.name) student.name = body.name;
      if (body.group) student.group = body.group;
      send(res, 200, student);
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/students\/(\d+)$/,
    handler: (req, res, ctx) => {
      const index = students.findIndex((s) => s.id === Number(ctx.params[0]));
      if (index === -1) return send(res, 404, { error: 'Студент не найден', status: 404 });
      const [removed] = students.splice(index, 1);
      send(res, 200, { deleted: true, id: removed.id });
    },
  },
  {
    method: 'GET',
    pattern: /^\/$/,
    handler: (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h1>Лабораторная работа №20</h1><p>Студент: ${FIO}</p><p>Группа: ${GROUP}</p><p>Вариант: ${VARIANT}</p>`);
    },
  },
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathName = url.pathname;
  const matched = routes.filter((route) => route.pattern.test(pathName));

  try {
    if (matched.length === 0) {
      send(res, 404, { error: 'Маршрут не найден', status: 404 });
    } else {
      const route = matched.find((r) => r.method === req.method);
      if (!route) {
        send(res, 405, { error: 'Метод не поддерживается', status: 405 });
      } else {
        const params = pathName.match(route.pattern).slice(1);
        await route.handler(req, res, { params, query: url.searchParams });
      }
    }
  } catch (err) {
    send(res, 400, { error: 'Некорректный запрос', status: 400 });
  }

  const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log(`[${time}] [${GROUP}] ${req.method} ${req.url} ${res.statusCode}`);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
});
