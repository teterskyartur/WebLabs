'use strict';

// Юнит-тесты валидации (Joi-схемы и middleware) — без обращения к БД.

const test = require('node:test');
const assert = require('node:assert');

const User = require('../../src/models/user');
const { schemas, validate, toDetails } = require('../../src/middleware/validationMiddleware');

test('схема createUser принимает корректные данные', () => {
  const { error, value } = schemas.createUser.validate({
    name: 'Иван',
    email: 'IVAN@example.com',
    group_name: 'ББМО-01-23',
    age: 20,
    course: 2,
  });
  assert.strictEqual(error, undefined);
  assert.strictEqual(value.email, 'ivan@example.com'); // lowercase
});

test('схема createUser отклоняет короткое имя и неверный email', () => {
  const { error } = schemas.createUser.validate({ name: 'П', email: 'invalid', group_name: 'ББМО-01-23' }, { abortEarly: false });
  assert.ok(error);
  const details = toDetails(error);
  const fields = details.map((d) => d.field);
  assert.ok(fields.includes('name'));
  assert.ok(fields.includes('email'));
  assert.match(details.find((d) => d.field === 'name').message, /минимум 2 символа/);
  assert.match(details.find((d) => d.field === 'email').message, /неверный формат/);
});

test('схема listQuery отклоняет page=0', () => {
  const { error } = schemas.listQuery.validate({ page: 0 });
  assert.ok(error);
  const details = toDetails(error);
  assert.strictEqual(details[0].field, 'page');
  assert.match(details[0].message, /больше 0/);
});

test('схема listQuery ограничивает limit и проверяет sort из белого списка', () => {
  assert.ok(schemas.listQuery.validate({ limit: 1000 }).error);
  assert.ok(schemas.listQuery.validate({ sort: 'phone' }).error);
  assert.strictEqual(schemas.listQuery.validate({ sort: '-created_at' }).error, undefined);
});

test('validate(body) бросает ошибку 400 с details', async () => {
  const mw = validate('body', schemas.createUser);
  const ctx = { request: { body: { name: 'X', email: 'bad' } } };
  await assert.rejects(() => mw(ctx, async () => {}), (err) => {
    assert.strictEqual(err.status, 400);
    assert.strictEqual(err.message, 'Validation failed');
    assert.ok(Array.isArray(err.details));
    return true;
  });
});

test('validate(query) нормализует числовые параметры', async () => {
  const mw = validate('query', schemas.listQuery);
  const ctx = { query: { page: '2', limit: '5' } };
  await mw(ctx, async () => {});
  assert.strictEqual(ctx.validatedQuery.page, 2);
  assert.strictEqual(ctx.validatedQuery.limit, 5);
});

test('модель User.validate проверяет диапазон возраста', () => {
  const bad = User.validate({ name: 'Иван', email: 'a@b.com', group_name: 'ББМО-01-23', age: 5 }, { partial: false });
  assert.strictEqual(bad.valid, false);
  const good = User.validate({ name: 'Иван', email: 'a@b.com', group_name: '478', age: 20 }, { partial: false });
  assert.strictEqual(good.valid, true);
});
