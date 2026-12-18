'use strict';

// Управление соединением с MongoDB (драйвер v6).
// Поддерживает fallback на URI без аутентификации, если .env-URI недоступен.

const { MongoClient } = require('mongodb');
const config = require('./config');

let client = null;
let db = null;

function maskUri(uri) {
  return uri.replace(/\/\/([^:/@]+):[^@]+@/, '//$1:****@');
}

// Список кандидатов подключения: сначала URI из .env, затем локальные варианты.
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
      console.log(`[INFO] MongoDB подключена: ${config.DB_NAME} (${maskUri(uri)})`);
      return db;
    } catch (err) {
      lastErr = err;
      await candidate.close().catch(() => {});
      console.log(`[WARN] Не удалось подключиться к ${maskUri(uri)}: ${err.message}`);
    }
  }
  throw lastErr;
}

function isConnected() {
  return !!db;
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

// Индексы коллекции users: уникальный email, текстовый поиск по name/email,
// составной индекс по группе и курс, индекс по deleted_at (мягкое удаление).
async function ensureSchema() {
  const database = getDb();
  const users = database.collection(config.COLLECTION_USERS);

  await users.createIndex({ email: 1 }, { unique: true, sparse: true });
  await users.createIndex({ name: 'text', email: 'text' }, { name: 'user_text_idx' });
  await users.createIndex({ group_name: 1, course: 1 });
  await users.createIndex({ deleted_at: 1 });

  console.log('[INFO] Индексы коллекции users созданы');
}

module.exports = { connect, getDb, getClient, isConnected, close, ensureSchema };
