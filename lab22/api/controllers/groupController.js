// Контроллер групп.
'use strict';

const groupService = require('../services/groupService');
const cache = require('../services/cacheService');

// GET /api/groups — список групп
exports.list = async (ctx) => {
  const key = 'groups:list';
  const cached = cache.get(key);
  if (cached) {
    ctx.body = cached;
    return;
  }
  const body = { data: await groupService.list(ctx.db) };
  cache.set(key, body);
  ctx.body = body;
};

// POST /api/groups — создание группы
exports.create = async (ctx) => {
  const row = await groupService.create(ctx.db, ctx.request.body || {});
  cache.invalidatePrefix('groups:');
  ctx.status = 201;
  ctx.body = row;
};

// GET /api/groups/:id/students — студенты группы
exports.students = async (ctx) => {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    ctx.status = 400;
    ctx.body = { error: 'Некорректный id', code: 'BAD_ID', status: 400 };
    return;
  }
  const result = await groupService.studentsOfGroup(ctx.db, id);
  if (!result) {
    ctx.status = 404;
    ctx.body = { error: 'Группа не найдена', code: 'NOT_FOUND', status: 404 };
    return;
  }
  ctx.body = { group: result.group.name, data: result.students };
};
