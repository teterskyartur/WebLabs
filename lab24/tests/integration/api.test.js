'use strict';

// Интеграционные тесты API через fetch (node:test + node:assert).
// Тесты, требующие MongoDB, автоматически пропускаются при недоступности БД.

const test = require('node:test');
const assert = require('node:assert');

const db = require('../../src/db');
const { buildApp } = require('../../src/app');

let server;
let baseUrl;
let connected = false;

const uniqueEmail = () => `it_${Date.now()}_${Math.floor(Math.random() * 1e6)}@example.com`;

test.before(async () => {
  try {
    await db.connect();
    await db.ensureSchema();
    connected = true;
  } catch (err) {
    connected = false;
    console.log(`[TEST] MongoDB недоступна, интеграционные тесты с БД будут пропущены: ${err.message}`);
  }

  const app = buildApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db.close();
});

test('GET /health возвращает статус и заголовок X-Group', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('x-group'), '478');
  const body = await res.json();
  assert.ok(['ok', 'degraded'].includes(body.status));
  assert.ok('uptime' in body);
  assert.ok('db' in body);
});

test('GET /metrics отдаёт метрики Prometheus', async () => {
  await fetch(`${baseUrl}/health`);
  const res = await fetch(`${baseUrl}/metrics`);
  assert.strictEqual(res.status, 200);
  const text = await res.text();
  assert.match(text, /http_requests_total/);
});

test('GET /api-docs.json отдаёт OpenAPI-спецификацию', async () => {
  const res = await fetch(`${baseUrl}/api-docs.json`);
  assert.strictEqual(res.status, 200);
  const spec = await res.json();
  assert.strictEqual(spec.openapi, '3.0.0');
  assert.ok(spec.paths['/api/users']);
});

test('POST /api/users без токена — 401', async (t) => {
  if (!connected) return t.skip('MongoDB недоступна');
  const res = await fetch(`${baseUrl}/api/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Иван', email: uniqueEmail(), group_name: 'ББМО-01-23' }),
  });
  assert.strictEqual(res.status, 401);
});

test('GET /api/users список (пагинация/метаданные)', async (t) => {
  if (!connected) return t.skip('MongoDB недоступна');
  const res = await fetch(`${baseUrl}/api/users?page=1&limit=5`);
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.data));
  assert.ok(body.pagination);
  assert.strictEqual(body.pagination.page, 1);
  assert.strictEqual(body.pagination.limit, 5);
});

test('GET /api/users?page=0 — 400 с details', async (t) => {
  if (!connected) return t.skip('MongoDB недоступна');
  const res = await fetch(`${baseUrl}/api/users?page=0`);
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.strictEqual(body.error, 'Validation failed');
  assert.ok(Array.isArray(body.details));
  assert.strictEqual(body.details[0].field, 'page');
});

test('полный цикл регистрации, входа и защищённого запроса', async (t) => {
  if (!connected) return t.skip('MongoDB недоступна');
  const email = uniqueEmail();

  // Регистрация.
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Тест Тестов', email, password: 'secret123' }),
  });
  assert.strictEqual(regRes.status, 201);
  const reg = await regRes.json();
  assert.ok(reg.accessToken && reg.refreshToken);
  assert.ok(reg.data.userId);

  // Создание пользователя с токеном.
  const createRes = await fetch(`${baseUrl}/api/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.accessToken}` },
    body: JSON.stringify({ name: 'Новый Пользователь', email: uniqueEmail(), group_name: 'ББМО-01-23', age: 20 }),
  });
  assert.strictEqual(createRes.status, 201);
  const created = await createRes.json();
  const userId = created.data._id;

  // Обновление.
  const updRes = await fetch(`${baseUrl}/api/users/${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.accessToken}` },
    body: JSON.stringify({ age: 21 }),
  });
  assert.strictEqual(updRes.status, 200);

  // Владелец может удалить своего пользователя? Нет — другой пользователь, значит 403.
  const delRes = await fetch(`${baseUrl}/api/users/${userId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${reg.accessToken}` },
  });
  assert.strictEqual(delRes.status, 403);

  // Вход с неверным паролем.
  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrong' }),
  });
  assert.strictEqual(badLogin.status, 401);
  const badBody = await badLogin.json();
  assert.strictEqual(badBody.error, 'Invalid credentials');

  // Вход корректный.
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123' }),
  });
  assert.strictEqual(loginRes.status, 200);
  const login = await loginRes.json();
  assert.strictEqual(login.expiresIn, 900);

  // Обычный пользователь не имеет доступа к административному маршруту.
  const adminRes = await fetch(`${baseUrl}/api/admin/users`, {
    headers: { Authorization: `Bearer ${login.accessToken}` },
  });
  assert.strictEqual(adminRes.status, 403);

  // Обновление токена.
  const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: login.refreshToken }),
  });
  assert.strictEqual(refreshRes.status, 200);
  const refreshed = await refreshRes.json();
  assert.ok(refreshed.accessToken);
});

test('статистика и поиск возвращают данные', async (t) => {
  if (!connected) return t.skip('MongoDB недоступна');
  const statsRes = await fetch(`${baseUrl}/api/users/stats`);
  assert.strictEqual(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.ok('total' in stats);
  assert.ok('averageAge' in stats);
  assert.ok('byGroup' in stats);
  assert.ok('byCourse' in stats);
});
