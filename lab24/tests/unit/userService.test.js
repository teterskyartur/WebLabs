'use strict';

// Юнит-тесты сервиса users (чистые функции: построение запроса) — без БД.

const test = require('node:test');
const assert = require('node:assert');

const service = require('../../src/services/userService');

test('buildQuery: значения по умолчанию', () => {
  const q = service.buildQuery({});
  assert.strictEqual(q.page, 1);
  assert.strictEqual(q.limit, 10);
  assert.strictEqual(q.skip, 0);
  assert.deepStrictEqual(q.sortObj, { created_at: -1 });
});

test('buildQuery: пагинация вычисляет skip', () => {
  const q = service.buildQuery({ page: 3, limit: 5 });
  assert.strictEqual(q.skip, 10);
  assert.strictEqual(q.page, 3);
  assert.strictEqual(q.limit, 5);
});

test('buildQuery: limit ограничен 100', () => {
  assert.strictEqual(service.buildQuery({ limit: 500 }).limit, 100);
});

test('buildQuery: фильтры group_name/course/age', () => {
  const q = service.buildQuery({ group_name: '478', course: 2, age_min: 18, age_max: 25 });
  assert.strictEqual(q.filter.group_name, '478');
  assert.strictEqual(q.filter.course, 2);
  assert.deepStrictEqual(q.filter.age, { $gte: 18, $lte: 25 });
});

test('buildQuery: сортировка по белому списку полей', () => {
  assert.deepStrictEqual(service.buildQuery({ sort: 'name' }).sortObj, { name: 1 });
  assert.deepStrictEqual(service.buildQuery({ sort: '-name' }).sortObj, { name: -1 });
  assert.deepStrictEqual(service.buildQuery({ sort: '-created_at' }).sortObj, { created_at: -1 });
});

test('buildQuery: недопустимое поле сортировки игнорируется', () => {
  assert.deepStrictEqual(service.buildQuery({ sort: 'password' }).sortObj, { created_at: -1 });
});

test('buildQuery: поиск формирует $or по name/email', () => {
  const q = service.buildQuery({ search: 'Иван' });
  assert.ok(Array.isArray(q.filter.$or));
  assert.strictEqual(q.filter.$or.length, 2);
});

test('классы ошибок содержат корректный статус', () => {
  assert.strictEqual(new service.ValidationError([]).status, 400);
  assert.strictEqual(new service.NotFoundError().status, 404);
  assert.strictEqual(new service.ConflictError().status, 409);
});
