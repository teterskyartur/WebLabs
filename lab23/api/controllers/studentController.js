'use strict';

// Контроллеры REST API для студентов.

const service = require('../services/studentService');
const metrics = require('../services/metrics');
const config = require('../config');

function parsePagination(query) {
  const limit = Math.min(Number(query.limit) || 10, 100);
  const offset = Number(query.offset) || 0;
  let sort;
  if (query.sort) {
    const [field, dir] = String(query.sort).split(':');
    const direction = dir === 'asc' ? 1 : -1;
    const allowed = ['name', 'grade', 'course', 'created_at'];
    if (allowed.includes(field)) sort = { field, direction };
  }
  return { limit, offset, group: query.group, sort };
}

async function listStudents(ctx) {
  const options = parsePagination(ctx.query);
  const result = await service.list(options);
  ctx.body = {
    data: result.data,
    pagination: { total: result.total, limit: result.limit, offset: result.offset },
    cached: result.cached,
  };
}

async function getStudent(ctx) {
  ctx.body = { data: await service.getById(ctx.params.id) };
}

async function createStudent(ctx) {
  const created = await service.create(ctx.request.body || {});
  ctx.status = 201;
  ctx.body = { data: created };
}

async function updateStudent(ctx) {
  const updated = await service.update(ctx.params.id, ctx.request.body || {});
  ctx.body = { data: updated };
}

async function deleteStudent(ctx) {
  const deleted = await service.remove(ctx.params.id);
  ctx.body = { data: deleted };
}

async function getStats(ctx) {
  ctx.body = await service.stats();
}

async function searchStudents(ctx) {
  const q = ctx.query.q || '';
  ctx.body = await service.search(q);
}

async function batchCreateStudents(ctx) {
  const result = await service.batchCreate(ctx.request.body || []);
  ctx.status = 201;
  ctx.body = result;
}

function getMetrics(ctx) {
  ctx.body = { ...metrics.snapshot(), cacheSize: service.cache.size };
}

function health(ctx) {
  ctx.body = {
    status: 'ok',
    student: config.FIO,
    group: config.GROUP,
    variant: config.VARIANT,
    db: config.DB_NAME,
  };
}

module.exports = {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  getStats,
  searchStudents,
  batchCreateStudents,
  getMetrics,
  health,
};
