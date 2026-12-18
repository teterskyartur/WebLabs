#!/usr/bin/env node
'use strict';

// Миграция 001: создание индексов коллекции users.
// Запуск: node lab24/migrations/001_create_indexes.js

const db = require('../src/db');

async function up() {
  await db.connect();
  await db.ensureSchema();
  console.log('[MIGRATION] 001_create_indexes: применение завершено');
}

async function down() {
  await db.connect();
  const users = db.getDb().collection(require('../src/config').COLLECTION_USERS);
  await users.dropIndexes().catch(() => {});
  console.log('[MIGRATION] 001_create_indexes: откат выполнен');
}

if (require.main === module) {
  const action = process.argv[2] === 'down' ? down : up;
  action()
    .then(() => db.close())
    .catch((err) => {
      console.error(`[ERROR] Миграция не выполнена: ${err.message || err}`);
      process.exitCode = 1;
    });
}

module.exports = { up, down };
