'use strict';

// Юнит-тесты аутентификации: хэширование пароля, JWT, проверка ролей — без БД.

const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');

const authService = require('../../src/services/authService');
const config = require('../../src/config');
const { requireRole, extractToken } = require('../../src/middleware/authMiddleware');

test('хэширование пароля и проверка через bcrypt', async () => {
  const hash = await authService.hashPassword('secret123');
  assert.notStrictEqual(hash, 'secret123');
  assert.strictEqual(await authService.verifyPassword('secret123', hash), true);
  assert.strictEqual(await authService.verifyPassword('wrong', hash), false);
});

test('access-токен подписывается HS256 и содержит payload', () => {
  const token = authService.signAccessToken({ userId: 'u1', email: 'a@b.com', role: 'admin' });
  const decoded = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
  assert.strictEqual(decoded.userId, 'u1');
  assert.strictEqual(decoded.role, 'admin');
});

test('refresh-токен проверяется своим секретом', () => {
  const token = authService.signRefreshToken({ userId: 'u1', email: 'a@b.com', role: 'user' });
  const decoded = authService.verifyRefreshToken(token);
  assert.strictEqual(decoded.email, 'a@b.com');
  assert.throws(() => jwt.verify(token, config.JWT_SECRET), /invalid signature/);
});

test('requireRole: администратор проходит, пользователь получает 403', async () => {
  const mw = requireRole('admin');
  const adminCtx = { user: { role: 'admin' } };
  await mw(adminCtx, async () => { adminCtx.passed = true; });
  assert.strictEqual(adminCtx.passed, true);

  const userCtx = { user: { role: 'user' } };
  await mw(userCtx, async () => {});
  assert.strictEqual(userCtx.status, 403);
});

test('requireRole: без пользователя — 401', async () => {
  const mw = requireRole('admin');
  const ctx = {};
  await mw(ctx, async () => {});
  assert.strictEqual(ctx.status, 401);
});

test('extractToken корректно разбирает заголовок Authorization', () => {
  assert.strictEqual(extractToken({ get: () => 'Bearer abc.def.ghi' }), 'abc.def.ghi');
  assert.strictEqual(extractToken({ get: () => 'Token abc' }), null);
  assert.strictEqual(extractToken({ get: () => undefined }), null);
});
