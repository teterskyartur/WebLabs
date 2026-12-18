'use strict';

// Слой сервисов (services/userService.js) — бизнес-логика пользователей.
// Отвечает за уникальность email, хэширование пароля, имитацию email-уведомлений,
// логирование операций и вызовы моделей.

const bcrypt = require('bcryptjs');
const User = require('../models/user');
const emailService = require('./emailService');

const BCRYPT_ROUNDS = 10;

class ValidationError extends Error {
  constructor(details) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.status = 400;
    this.details = details;
  }
}

class NotFoundError extends Error {
  constructor(message = 'User not found') {
    super(message);
    this.name = 'NotFoundError';
    this.status = 404;
  }
}

class ConflictError extends Error {
  constructor(message = 'Email already exists') {
    super(message);
    this.name = 'ConflictError';
    this.status = 409;
  }
}

function log(tag, message) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  console.log(`[${ts}] [${tag}] ${message}`);
}

// Удаляет чувствительные поля (хэш пароля) из объекта пользователя перед ответом.
function sanitize(user) {
  if (!user) return user;
  const { password, ...rest } = user;
  return rest;
}

// Проверка уникальности email. excludeId — при обновлении самого себя.
async function ensureUniqueEmail(email, excludeId = null) {
  log('SERVICE', 'Проверка уникальности email');
  const existing = await User.findByEmail(email);
  if (existing && String(existing._id) !== String(excludeId)) {
    log('SERVICE', 'Email уже существует');
    throw new ConflictError('Email already exists');
  }
  return true;
}

async function hashPasswordIfPresent(data) {
  if (data && typeof data.password === 'string' && data.password) {
    data.password = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  }
  return data;
}

// Пагинация/фильтры/сортировка → объект запроса к модели.
function buildQuery({ page = 1, limit = 10, sort, group_name, course, age_min, age_max, search } = {}) {
  const filter = {};
  if (group_name) filter.group_name = group_name;
  if (course !== undefined) filter.course = course;
  if (age_min !== undefined || age_max !== undefined) {
    filter.age = {};
    if (age_min !== undefined) filter.age.$gte = age_min;
    if (age_max !== undefined) filter.age.$lte = age_max;
  }
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  let sortObj = { created_at: -1 };
  if (sort) {
    const desc = sort.startsWith('-');
    const field = desc ? sort.slice(1) : sort;
    const allowed = ['name', 'age', 'email', 'created_at', 'course'];
    if (allowed.includes(field)) sortObj = { [field]: desc ? -1 : 1 };
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  return { filter, sortObj, skip, limit: safeLimit, page: safePage };
}

async function list(query = {}) {
  const { filter, sortObj, skip, limit, page } = buildQuery(query);
  const { data, total } = await User.findAll({ filter, sort: sortObj, skip, limit });
  const pages = Math.max(1, Math.ceil(total / limit));
  return { data: data.map(sanitize), pagination: { total, page, limit, pages } };
}

async function getById(id) {
  const user = await User.findById(id);
  if (!user) throw new NotFoundError();
  return sanitize(user);
}

async function create(data) {
  log('SERVICE', `Создание пользователя: ${data.email}`);

  const { valid, errors } = User.validate(data, { partial: false });
  if (!valid) throw new ValidationError(errors);

  await ensureUniqueEmail(data.email);
  await hashPasswordIfPresent(data);

  log('MODEL', 'insertOne');
  const created = await User.create(data);
  await emailService.sendWelcomeEmail(created.email, created.name);
  return sanitize(created);
}

async function update(id, data) {
  const existing = await User.findById(id);
  if (!existing) throw new NotFoundError();

  const { valid, errors } = User.validate(data, { partial: true });
  if (!valid) throw new ValidationError(errors);

  if (data.email && data.email.toLowerCase() !== existing.email) {
    await ensureUniqueEmail(data.email, id);
  }
  await hashPasswordIfPresent(data);

  const updated = await User.update(id, data);
  if (!updated) throw new NotFoundError();
  return sanitize(updated);
}

// Мягкое удаление (проставляется deleted_at).
async function remove(id) {
  const deleted = await User.delete(id);
  if (!deleted) throw new NotFoundError();
  await emailService.sendDeleteNotification(deleted.email);
  return sanitize(deleted);
}

async function search(query) {
  if (!query) return { found: 0, data: [] };
  const data = await User.searchText(query);
  return { found: data.length, data: data.map(sanitize) };
}

// Статистика через агрегацию MongoDB.
async function stats() {
  const rows = await User.aggregate([
    { $match: { deleted_at: null } },
    {
      $facet: {
        overall: [{ $group: { _id: null, total: { $sum: 1 }, averageAge: { $avg: '$age' } } }],
        byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        byCourse: [{ $group: { _id: '$course', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
      },
    },
  ]);

  const facet = rows[0] || {};
  const overall = (facet.overall && facet.overall[0]) || { total: 0, averageAge: 0 };
  const byGroup = {};
  for (const r of facet.byGroup || []) byGroup[r._id] = r.count;
  const byCourse = {};
  for (const r of facet.byCourse || []) byCourse[String(r._id)] = r.count;

  return {
    total: overall.total,
    averageAge: Math.round((overall.averageAge || 0) * 100) / 100,
    byGroup,
    byCourse,
  };
}

function csvEscape(value) {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function exportCsv() {
  const { data } = await User.findAll({ limit: 10000 });
  const header = ['_id', 'name', 'email', 'group_name', 'age', 'course', 'created_at'];
  const lines = [header.join(',')];
  for (const u of data) {
    lines.push(header.map((h) => csvEscape(h === '_id' ? String(u._id) : (h === 'created_at' ? (u.created_at && u.created_at.toISOString()) : u[h]))).join(','));
  }
  return lines.join('\n');
}

function parseCsv(text) {
  const lines = String(text).trim().split(/\r?\n/);
  const rows = lines.map((l) => l.split(',').map((s) => s.trim()));
  if (rows[0] && rows[0][0].toLowerCase().includes('name')) rows.shift();
  return rows.filter((r) => r[0]);
}

// Импорт данных: принимает массив объектов или CSV-строку.
async function importData(payload) {
  let items = [];
  if (Array.isArray(payload)) {
    items = payload;
  } else if (payload && typeof payload.csv === 'string') {
    items = parseCsv(payload.csv).map((r) => ({
      name: r[0], email: r[1], group_name: r[2], age: r[3] ? Number(r[3]) : undefined, course: r[4] ? Number(r[4]) : undefined,
    }));
  } else {
    throw new ValidationError([{ field: 'body', message: 'передайте массив пользователей или поле csv' }]);
  }

  const added = [];
  const failed = [];
  for (let i = 0; i < items.length; i++) {
    try {
      const { valid, errors } = User.validate(items[i], { partial: false });
      if (!valid) throw new ValidationError(errors);
      await ensureUniqueEmail(items[i].email);
      await hashPasswordIfPresent(items[i]);
      added.push(sanitize(await User.create(items[i])));
    } catch (err) {
      failed.push({ index: i, error: err.message });
    }
  }
  return { imported: added.length, failed };
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  search,
  stats,
  exportCsv,
  importData,
  ensureUniqueEmail,
  buildQuery,
  sanitize,
  ValidationError,
  NotFoundError,
  ConflictError,
};
