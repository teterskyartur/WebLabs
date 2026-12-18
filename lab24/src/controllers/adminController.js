'use strict';

// Контроллеры администратора (только роль admin).

const User = require('../models/user');

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: Полный список пользователей (только admin)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Список пользователей }
 *       401: { description: Нет токена }
 *       403: { description: Недостаточно прав }
 */
async function listAllUsers(ctx) {
  const { data, total } = await User.findAll({ limit: 1000, includeDeleted: true, sort: { created_at: -1 } });
  // Скрываем хэши паролей.
  const safe = data.map(({ password, ...u }) => u);
  ctx.body = { data: safe, total };
}

module.exports = { listAllUsers };
