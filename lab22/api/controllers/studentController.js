// Контроллер студентов.
'use strict';

const studentService = require('../services/studentService');
const cache = require('../services/cacheService');
const { logSql } = require('../middleware/logger');

function parseListQuery(q) {
  const options = {};
  if (q.group) options.group_name = q.group;
  else if (q.group_name) options.group_name = q.group_name;
  if (q.course) options.course = Number(q.course);
  if (q.grade_min) options.grade_min = Number(q.grade_min);
  if (q.grade_max) options.grade_max = Number(q.grade_max);
  if (q.sort) options.sort = q.sort;
  options.limit = q.limit ? Number(q.limit) : 10;
  options.offset = q.offset ? Number(q.offset) : 0;
  return options;
}

function notFound(ctx, message) {
  ctx.status = 404;
  ctx.body = { error: message, code: 'NOT_FOUND', status: 404 };
}

// GET /api/students — список с пагинацией
exports.list = async (ctx) => {
  const options = parseListQuery(ctx.query);
  const key = `students:list:${JSON.stringify(options)}`;
  const cached = cache.get(key);
  if (cached) {
    ctx.body = cached;
    return;
  }
  const { items, total, limit, offset, pages } = await studentService.list(ctx.db, options);
  const body = { data: items, pagination: { total, limit, offset, pages } };
  cache.set(key, body);
  ctx.body = body;
};

// GET /api/students/stats — статистика
exports.stats = async (ctx) => {
  const key = 'students:stats';
  const cached = cache.get(key);
  if (cached) {
    ctx.body = cached;
    return;
  }
  const body = await studentService.stats(ctx.db);
  cache.set(key, body);
  ctx.body = body;
};

// GET /api/students/:id — один студент
exports.getById = async (ctx) => {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    ctx.status = 400;
    ctx.body = { error: 'Некорректный id', code: 'BAD_ID', status: 400 };
    return;
  }
  const key = `students:item:${id}`;
  const cached = cache.get(key);
  if (cached) {
    ctx.body = cached;
    return;
  }
  const row = await studentService.getById(ctx.db, id);
  if (!row) {
    notFound(ctx, 'Студент не найден');
    return;
  }
  cache.set(key, row);
  ctx.body = row;
};

// POST /api/students — создание
exports.create = async (ctx) => {
  const row = await studentService.create(ctx.db, ctx.request.body || {});
  cache.invalidatePrefix('students:');
  ctx.status = 201;
  ctx.body = row;
};

// PUT /api/students/:id — обновление
exports.update = async (ctx) => {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    ctx.status = 400;
    ctx.body = { error: 'Некорректный id', code: 'BAD_ID', status: 400 };
    return;
  }
  const row = await studentService.update(ctx.db, id, ctx.request.body || {});
  if (!row) {
    notFound(ctx, 'Студент не найден');
    return;
  }
  cache.invalidatePrefix('students:');
  ctx.body = row;
};

// DELETE /api/students/:id — удаление
exports.remove = async (ctx) => {
  const id = Number(ctx.params.id);
  const affected = await studentService.remove(ctx.db, id);
  if (!affected) {
    notFound(ctx, 'Студент не найден');
    return;
  }
  cache.invalidatePrefix('students:');
  ctx.body = { deleted: affected };
};

// POST /api/students/batch — массовое создание в транзакции
exports.createBatch = async (ctx) => {
  const created = await studentService.createBatch(ctx.db, ctx.request.body, logSql);
  cache.invalidatePrefix('students:');
  ctx.status = 201;
  ctx.body = { created, transaction: 'committed' };
};
