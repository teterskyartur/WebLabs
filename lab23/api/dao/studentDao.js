'use strict';

// StudentDAO — слой доступа к данным (Data Access Object).

const db = require('../config/db');
const config = require('../config');
const Student = require('../models/student');

class StudentDAO {
  collection() {
    return db.getDb().collection(config.COLLECTION);
  }

  async create(data) {
    const doc = { ...Student.normalize(data), created_at: new Date() };
    const result = await this.collection().insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  async findById(id) {
    const _id = Student.toObjectId(id);
    if (!_id) return null;
    return this.collection().findOne({ _id });
  }

  async findAll({ filter = {}, sort = { created_at: -1 }, limit = 10, offset = 0 } = {}) {
    const collection = this.collection();
    const [data, total] = await Promise.all([
      collection.find(filter).sort(sort).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);
    return { data, total, limit, offset };
  }

  async update(id, data) {
    const _id = Student.toObjectId(id);
    if (!_id) return null;
    const update = { ...Student.normalize(data), updated_at: new Date() };
    const result = await this.collection().findOneAndUpdate(
      { _id },
      { $set: update },
      { returnDocument: 'after' },
    );
    return result || null;
  }

  async delete(id) {
    const _id = Student.toObjectId(id);
    if (!_id) return null;
    const result = await this.collection().findOneAndDelete({ _id });
    return result || null;
  }

  // Текстовый поиск с ранжированием по релевантности.
  async search(query) {
    const collection = this.collection();
    if (!query) return { found: 0, data: [] };

    const filter = { $text: { $search: query } };
    const cursor = collection.find(filter, {
      projection: { name: 1, group_name: 1, grade: 1, score: { $meta: 'textScore' } },
    });
    const data = await cursor.sort({ score: { $meta: 'textScore' } }).limit(50).toArray();
    return { found: data.length, data };
  }

  // Агрегация: всего, средний балл, распределение по группам.
  async getStats() {
    const collection = this.collection();
    const rows = await collection.aggregate([
      {
        $facet: {
          overall: [
            { $group: { _id: null, total: { $sum: 1 }, averageGrade: { $avg: '$grade' } } },
          ],
          byGroup: [
            { $group: { _id: '$group_name', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ]).toArray();

    const facet = rows[0] || {};
    const overall = (facet.overall && facet.overall[0]) || { total: 0, averageGrade: 0 };
    const byGroup = {};
    for (const row of facet.byGroup || []) byGroup[row._id] = row.count;

    return {
      total: overall.total,
      averageGrade: Math.round((overall.averageGrade || 0) * 100) / 100,
      byGroup,
    };
  }

  // Массовая вставка. Если передана сессия — операция выполняется в транзакции.
  async batchCreate(items, session = null) {
    const docs = items.map((item) => ({ ...Student.normalize(item), created_at: new Date() }));
    const options = session ? { session } : {};
    const result = await this.collection().insertMany(docs, options);
    return result;
  }

  async count(filter = {}) {
    return this.collection().countDocuments(filter);
  }
}

module.exports = new StudentDAO();
