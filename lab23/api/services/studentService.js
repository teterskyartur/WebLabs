'use strict';

// Бизнес-логика студентов: валидация, кэш, транзакции.

const dao = require('../dao/studentDao');
const Student = require('../models/student');
const db = require('../config/db');
const config = require('../config');
const MemoryCache = require('./cache');

const cache = new MemoryCache(config.CACHE_TTL_MS);

class ValidationError extends Error {
  constructor(errors) {
    super('Ошибка валидации');
    this.name = 'ValidationError';
    this.status = 400;
    this.errors = errors;
  }
}

class NotFoundError extends Error {
  constructor(message = 'Студент не найден') {
    super(message);
    this.name = 'NotFoundError';
    this.status = 404;
  }
}

async function list(options) {
  const key = `students:list:${JSON.stringify(options)}`;
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  const filter = {};
  if (options.group) filter.group_name = options.group;
  const sort = options.sort ? { [options.sort.field]: options.sort.direction } : undefined;

  const result = await dao.findAll({
    filter,
    sort,
    limit: options.limit,
    offset: options.offset,
  });

  const value = { ...result, cached: false };
  cache.set(key, value);
  return value;
}

async function getById(id) {
  const key = `students:item:${id}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const student = await dao.findById(id);
  if (!student) throw new NotFoundError();
  cache.set(key, student);
  return student;
}

async function create(data) {
  const { valid, errors } = Student.validate(data, { partial: false });
  if (!valid) throw new ValidationError(errors);
  const created = await dao.create(data);
  cache.invalidate('students');
  return created;
}

async function update(id, data) {
  const { valid, errors } = Student.validate(data, { partial: true });
  if (!valid) throw new ValidationError(errors);
  const updated = await dao.update(id, data);
  if (!updated) throw new NotFoundError();
  cache.invalidate('students');
  return updated;
}

async function remove(id) {
  const deleted = await dao.delete(id);
  if (!deleted) throw new NotFoundError();
  cache.invalidate('students');
  return deleted;
}

async function search(query) {
  return dao.search(query);
}

async function stats() {
  const key = 'students:stats';
  const cached = cache.get(key);
  if (cached) return cached;
  const value = await dao.getStats();
  cache.set(key, value);
  return value;
}

// Массовая вставка в транзакции. При отсутствии реплика-сета — обычная вставка.
async function batchCreate(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError(['Тело запроса должно быть непустым массивом студентов']);
  }
  for (let i = 0; i < items.length; i++) {
    const { valid, errors } = Student.validate(items[i], { partial: false });
    if (!valid) throw new ValidationError(errors.map((e) => `Элемент #${i + 1}: ${e}`));
  }

  const client = db.getClient();
  const session = client.startSession();
  try {
    session.startTransaction();
    console.log(`[${new Date().toISOString()}] [${config.GROUP}] BEGIN TRANSACTION`);
    const result = await dao.batchCreate(items, session);
    await session.commitTransaction();
    console.log(`[${new Date().toISOString()}] [${config.GROUP}] COMMIT`);
    cache.invalidate('students');
    return { inserted: result.insertedCount, transaction: 'committed' };
  } catch (err) {
    await session.abortTransaction().catch(() => {});
    // Standalone MongoDB не поддерживает транзакции — откатываемся на обычную вставку.
    if (/Transaction numbers are only allowed|replica set|mongos/i.test(err.message || '')) {
      const result = await dao.batchCreate(items);
      cache.invalidate('students');
      return { inserted: result.insertedCount, transaction: 'no-replica-set' };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  search,
  stats,
  batchCreate,
  cache,
  ValidationError,
  NotFoundError,
};
