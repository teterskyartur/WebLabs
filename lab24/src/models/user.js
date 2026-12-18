'use strict';

// Слой моделей (models/user.js).
// Класс User инкапсулирует работу с коллекцией users в MongoDB.
// Валидация (model-level) и нормализация данных выполняются здесь.

const { ObjectId } = require('mongodb');
const db = require('../db');
const config = require('../config');

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const ALLOWED_FIELDS = ['name', 'email', 'group_name', 'age', 'course', 'role', 'password', 'phone', 'avatar'];

class User {
  static collection() {
    return db.getDb().collection(config.COLLECTION_USERS);
  }

  static toObjectId(id) {
    if (id instanceof ObjectId) return id;
    if (typeof id === 'string' && ObjectId.isValid(id)) return new ObjectId(id);
    return null;
  }

  // Оставляет только известные поля и служебные метки.
  static normalize(data) {
    const doc = {};
    for (const field of ALLOWED_FIELDS) {
      if (data[field] !== undefined) doc[field] = data[field];
    }
    if (typeof doc.name === 'string') doc.name = doc.name.trim();
    if (typeof doc.email === 'string') doc.email = doc.email.trim().toLowerCase();
    return doc;
  }

  // Валидация на уровне модели. partial=true — для частичного обновления.
  static validate(data, { partial = false } = {}) {
    const errors = [];
    const value = data || {};

    const required = partial ? [] : ['name', 'email', 'group_name'];
    for (const field of required) {
      if (value[field] === undefined || value[field] === null || value[field] === '') {
        errors.push({ field, message: 'обязательное поле' });
      }
    }

    if (value.name !== undefined && value.name !== null) {
      if (typeof value.name !== 'string' || value.name.trim().length < 2) {
        errors.push({ field: 'name', message: 'минимум 2 символа' });
      }
    }
    if (value.email !== undefined && value.email !== null && value.email !== '') {
      if (typeof value.email !== 'string' || !EMAIL_RE.test(value.email)) {
        errors.push({ field: 'email', message: 'неверный формат' });
      }
    }
    if (value.group_name !== undefined && value.group_name !== null && value.group_name !== '') {
      if (typeof value.group_name !== 'string' || !config.GROUP_RE.test(value.group_name)) {
        errors.push({ field: 'group_name', message: 'формат ББМО-XX-XX' });
      }
    }
    if (value.age !== undefined && value.age !== null) {
      if (!Number.isInteger(value.age) || value.age < 16 || value.age > 100) {
        errors.push({ field: 'age', message: 'от 16 до 100' });
      }
    }
    if (value.course !== undefined && value.course !== null) {
      if (!Number.isInteger(value.course) || value.course < 1 || value.course > 4) {
        errors.push({ field: 'course', message: 'от 1 до 4' });
      }
    }

    return { valid: errors.length === 0, errors };
  }

  static async findAll({ filter = {}, sort = { created_at: -1 }, skip = 0, limit = 10, includeDeleted = false } = {}) {
    const collection = this.collection();
    const query = { ...filter };
    if (!includeDeleted && query.deleted_at === undefined) query.deleted_at = null;

    const [data, total] = await Promise.all([
      collection.find(query).sort(sort).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { data, total };
  }

  static async count(filter = {}) {
    return this.collection().countDocuments(filter);
  }

  static async findById(id, { includeDeleted = false } = {}) {
    const _id = this.toObjectId(id);
    if (!_id) return null;
    const query = { _id };
    if (!includeDeleted) query.deleted_at = null;
    return this.collection().findOne(query);
  }

  static async findByEmail(email) {
    if (typeof email !== 'string') return null;
    return this.collection().findOne({ email: email.trim().toLowerCase() });
  }

  static async create(data) {
    const now = new Date();
    const doc = {
      ...this.normalize(data),
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };
    const result = await this.collection().insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  static async update(id, data) {
    const _id = this.toObjectId(id);
    if (!_id) return null;
    const update = { ...this.normalize(data), updated_at: new Date() };
    const result = await this.collection().findOneAndUpdate(
      { _id, deleted_at: null },
      { $set: update },
      { returnDocument: 'after' },
    );
    return result || null;
  }

  // Мягкое удаление: проставляем флаг deleted_at.
  static async delete(id) {
    const _id = this.toObjectId(id);
    if (!_id) return null;
    const result = await this.collection().findOneAndUpdate(
      { _id, deleted_at: null },
      { $set: { deleted_at: new Date(), updated_at: new Date() } },
      { returnDocument: 'after' },
    );
    return result || null;
  }

  // Полное (физическое) удаление.
  static async hardDelete(id) {
    const _id = this.toObjectId(id);
    if (!_id) return null;
    const result = await this.collection().findOneAndDelete({ _id });
    return result || null;
  }

  static async aggregate(pipeline) {
    return this.collection().aggregate(pipeline).toArray();
  }

  // Текстовый поиск по name/email с ранжированием по релевантности.
  static async searchText(query, { limit = 50 } = {}) {
    const collection = this.collection();
    const filter = {
      $text: { $search: query },
      deleted_at: null,
    };
    const data = await collection
      .find(filter, { projection: { name: 1, email: 1, group_name: 1, course: 1, age: 1, score: { $meta: 'textScore' } } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .toArray();
    return data;
  }
}

module.exports = User;
