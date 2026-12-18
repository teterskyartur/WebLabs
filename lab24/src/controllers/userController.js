'use strict';

// Слой контроллеров (controllers/userController.js) — HTTP-уровень.
// Валидация входных данных выполняется middleware (Joi),
// здесь — вызов сервисов и установка ctx.body / ctx.status.

const service = require('../services/userService');

/**
 * @openapi
 * /api/users:
 *   get:
 *     tags: [Users]
 *     summary: Список пользователей (пагинация, фильтры, сортировка, поиск)
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100, default: 10 } }
 *       - { in: query, name: sort, schema: { type: string, enum: [name, -name, age, -age, email, -email, created_at, -created_at, course, -course] } }
 *       - { in: query, name: group_name, schema: { type: string, example: ББМО-01-23 } }
 *       - { in: query, name: course, schema: { type: integer } }
 *       - { in: query, name: age_min, schema: { type: integer } }
 *       - { in: query, name: age_max, schema: { type: integer } }
 *       - { in: query, name: search, schema: { type: string } }
 *     responses:
 *       200: { description: Список пользователей с метаданными пагинации }
 *       400: { description: Ошибка валидации query-параметров }
 *   post:
 *     tags: [Users]
 *     summary: Создание пользователя (требуется JWT)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, group_name]
 *             properties:
 *               name: { type: string, minLength: 2 }
 *               email: { type: string, format: email }
 *               group_name: { type: string, example: ББМО-01-23 }
 *               age: { type: integer, minimum: 16, maximum: 100 }
 *               course: { type: integer, minimum: 1, maximum: 4 }
 *     responses:
 *       201: { description: Пользователь создан }
 *       400: { description: Ошибка валидации }
 *       401: { description: Нет токена }
 *       409: { description: Email уже существует }
 *
 * /api/users/stats:
 *   get:
 *     tags: [Users]
 *     summary: Статистика по пользователям (агрегация)
 *     responses:
 *       200: { description: total, averageAge, byGroup, byCourse }
 *
 * /api/users/search:
 *   get:
 *     tags: [Users]
 *     summary: Поиск пользователей по имени и email (текстовый индекс)
 *     parameters:
 *       - { in: query, name: q, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: found, data }
 *
 * /api/users/export:
 *   get:
 *     tags: [Users]
 *     summary: Экспорт пользователей в CSV (format=csv|json)
 *     responses:
 *       200: { description: CSV или JSON }
 *
 * /api/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Получить пользователя по id
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Пользователь }
 *       404: { description: Не найден }
 *   put:
 *     tags: [Users]
 *     summary: Обновить пользователя (требуется JWT)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Обновлён }
 *       401: { description: Нет токена }
 *       404: { description: Не найден }
 *   delete:
 *     tags: [Users]
 *     summary: Мягкое удаление пользователя (админ или владелец)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Удалён }
 *       401: { description: Нет токена }
 *       403: { description: Недостаточно прав }
 *       404: { description: Не найден }
 */
async function listUsers(ctx) {
  const result = await service.list(ctx.validatedQuery || ctx.query);
  ctx.status = 200;
  ctx.body = { data: result.data, pagination: result.pagination };
}

async function getUser(ctx) {
  const user = await service.getById(ctx.params.id);
  ctx.body = { data: user };
}

async function createUser(ctx) {
  const created = await service.create(ctx.request.body || {});
  ctx.status = 201;
  ctx.body = { data: created };
}

async function updateUser(ctx) {
  const updated = await service.update(ctx.params.id, ctx.request.body || {});
  ctx.body = { data: updated };
}

// Удаление: разрешено администратору или владельцу записи.
async function deleteUser(ctx) {
  const user = await service.getById(ctx.params.id);
  const isAdmin = ctx.user && ctx.user.role === 'admin';
  const isOwner = ctx.user && (String(ctx.user.userId) === String(user._id) || ctx.user.email === user.email);
  if (!isAdmin && !isOwner) {
    ctx.status = 403;
    ctx.body = { error: 'Forbidden: только администратор или владелец может удалить пользователя', status: 403 };
    return;
  }
  const deleted = await service.remove(ctx.params.id);
  ctx.body = { data: deleted };
}

async function getStats(ctx) {
  // Формат соответствует примеру из методички: плоский объект статистики.
  ctx.body = await service.stats();
}

async function searchUsers(ctx) {
  const q = (ctx.validatedQuery && ctx.validatedQuery.q) || ctx.query.q || ctx.query.search || '';
  const result = await service.search(q);
  ctx.body = result;
}

async function exportUsers(ctx) {
  if (ctx.query.format === 'json') {
    const result = await service.list({ page: 1, limit: 100 });
    ctx.body = { data: result.data };
    return;
  }
  const csv = await service.exportCsv();
  ctx.type = 'text/csv';
  ctx.set('Content-Disposition', 'attachment; filename="users.csv"');
  ctx.body = csv;
}

async function importUsers(ctx) {
  const result = await service.importData(ctx.request.body || {});
  ctx.status = 201;
  ctx.body = { data: result };
}

// Загрузка аватара пользователя (файл обрабатывается multer).
async function uploadAvatar(ctx) {
  const file = ctx.req.file;
  if (!file) {
    ctx.status = 400;
    ctx.body = { error: 'Файл не передан', status: 400, details: 'Передайте файл в поле avatar (multipart/form-data)' };
    return;
  }
  const updated = await service.update(ctx.params.id, { avatar: `/uploads/${file.filename}` });
  ctx.body = { data: updated };
}

module.exports = {
  listUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
  getStats,
  searchUsers,
  exportUsers,
  importUsers,
  uploadAvatar,
};
