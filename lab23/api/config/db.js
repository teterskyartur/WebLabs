'use strict';

// Управление соединением с MongoDB.

const { MongoClient } = require('mongodb');
const config = require('./index');

let client = null;
let db = null;

function buildCandidates() {
  return [...new Set([
    config.MONGO_URI,
    `mongodb://localhost:27017/${config.DB_NAME}?replicaSet=rs0`,
    `mongodb://localhost:27017/${config.DB_NAME}`,
  ])];
}

async function connect() {
  let lastErr;
  for (const uri of buildCandidates()) {
    const candidate = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
    try {
      await candidate.connect();
      await candidate.db(config.DB_NAME).command({ ping: 1 });
      client = candidate;
      db = candidate.db(config.DB_NAME);
      console.log(`[INFO] MongoDB подключена: ${config.DB_NAME}`);
      return db;
    } catch (err) {
      lastErr = err;
      await candidate.close().catch(() => {});
    }
  }
  throw lastErr;
}

function getDb() {
  if (!db) throw new Error('MongoDB не подключена');
  return db;
}

function getClient() {
  if (!client) throw new Error('MongoDB не подключена');
  return client;
}

async function close() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

// Создание индексов и валидатора коллекции на уровне MongoDB.
async function ensureSchema() {
  const database = getDb();
  const collection = database.collection(config.COLLECTION);

  await collection.createIndex({ group_name: 1 });
  await collection.createIndex({ name: 'text' });
  await collection.createIndex({ email: 1 }, { unique: true, sparse: true });

  const validator = {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'group_name', 'course', 'grade'],
      properties: {
        name: { bsonType: 'string', description: 'обязательное строковое поле' },
        group_name: { enum: config.GROUPS, description: 'одна из групп 478/479/480' },
        course: { bsonType: 'number', minimum: 1, maximum: 6 },
        grade: { bsonType: 'number', minimum: 2, maximum: 5 },
        email: { bsonType: 'string' },
      },
    },
  };

  try {
    await database.command({
      collMod: config.COLLECTION,
      validator,
      validationLevel: 'moderate',
    });
  } catch (err) {
    // Коллекция ещё не создана — создаём с валидатором.
    await database
      .createCollection(config.COLLECTION, { validator, validationLevel: 'moderate' })
      .catch(() => {});
  }

  console.log('[INFO] Индексы созданы: group_name_1, name_text');
}

module.exports = { connect, getDb, getClient, close, ensureSchema };
