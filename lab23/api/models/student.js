'use strict';

// Модель Student: JSON Schema и валидация на уровне приложения.

const { ObjectId } = require('mongodb');
const config = require('../config');

// JSON Schema для документов students.
const schema = {
  type: 'object',
  required: ['name', 'group_name', 'course', 'grade'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 2, maxLength: 100 },
    group_name: { type: 'string', enum: config.GROUPS },
    course: { type: 'integer', minimum: 1, maximum: 6 },
    grade: { type: 'number', minimum: 2, maximum: 5 },
    email: { type: 'string', maxLength: 120 },
  },
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Валидация объекта данных. partial — для частичного обновления (PUT).
function validate(data, { partial = false } = {}) {
  const errors = [];
  const value = data || {};

  const required = partial ? [] : schema.required;
  for (const field of required) {
    if (value[field] === undefined || value[field] === null) {
      errors.push(`Поле "${field}" обязательно`);
    }
  }

  if (value.name !== undefined) {
    if (typeof value.name !== 'string' || value.name.trim().length < 2) {
      errors.push('Поле "name" должно быть строкой не короче 2 символов');
    }
  }

  if (value.group_name !== undefined && !config.GROUPS.includes(value.group_name)) {
    errors.push(`Поле "group_name" должно быть одним из: ${config.GROUPS.join(', ')}`);
  }

  if (value.course !== undefined) {
    if (!Number.isInteger(value.course) || value.course < 1 || value.course > 6) {
      errors.push('Поле "course" должно быть целым числом от 1 до 6');
    }
  }

  if (value.grade !== undefined) {
    if (typeof value.grade !== 'number' || Number.isNaN(value.grade) || value.grade < 2 || value.grade > 5) {
      errors.push('Поле "grade" должно быть числом от 2 до 5');
    }
  }

  if (value.email !== undefined && value.email !== null && value.email !== '') {
    if (typeof value.email !== 'string' || !EMAIL_RE.test(value.email)) {
      errors.push('Поле "email" имеет неверный формат');
    }
  }

  return { valid: errors.length === 0, errors };
}

// Оставляет только известные поля и ставит служебные метки времени.
function normalize(data) {
  const allowed = ['name', 'group_name', 'course', 'grade', 'email'];
  const doc = {};
  for (const field of allowed) {
    if (data[field] !== undefined) doc[field] = data[field];
  }
  if (typeof doc.name === 'string') doc.name = doc.name.trim();
  return doc;
}

function toObjectId(id) {
  if (id instanceof ObjectId) return id;
  if (typeof id === 'string' && ObjectId.isValid(id)) return new ObjectId(id);
  return null;
}

module.exports = { schema, validate, normalize, toObjectId };
