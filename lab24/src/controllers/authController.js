'use strict';

// Контроллеры аутентификации.

const authService = require('../services/authService');
const { extractToken } = require('../middleware/authMiddleware');

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Регистрация пользователя
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string, minLength: 2 }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 6 }
 *               group_name: { type: string }
 *     responses:
 *       201: { description: Токены и данные пользователя }
 *       400: { description: Ошибка валидации }
 *       409: { description: Email уже существует }
 *
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Вход, возвращает JWT
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200: { description: accessToken, refreshToken, expiresIn }
 *       401: { description: Неверные учётные данные }
 *
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Обновление access-токена
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200: { description: Новая пара токенов }
 *       401: { description: Недействительный refresh-токен }
 *
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Выход (отзыв токенов)
 *     responses:
 *       200: { description: Токены отозваны }
 */
async function register(ctx) {
  const result = await authService.register(ctx.request.body || {});
  ctx.status = 201;
  ctx.body = result;
}

async function login(ctx) {
  const result = await authService.login(ctx.request.body || {});
  ctx.body = result;
}

async function refresh(ctx) {
  const { refreshToken } = ctx.request.body || {};
  const result = await authService.refresh(refreshToken);
  ctx.body = result;
}

async function logout(ctx) {
  const { refreshToken } = ctx.request.body || {};
  if (refreshToken) authService.revokeRefresh(refreshToken);
  authService.revokeAccess(extractToken(ctx));
  ctx.body = { data: { message: 'Выход выполнен, токены отозваны' } };
}

module.exports = { register, login, refresh, logout };
