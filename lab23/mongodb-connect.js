#!/usr/bin/env node
'use strict';

// Лабораторная работа № 23. Задание 1 (Базовый уровень)
// Подключение к MongoDB и выполнение простого запроса.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { MongoClient } = require('mongodb');

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';
const ENV_URI = process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Список URI для попытки подключения: сначала из .env (с аутентификацией),
// затем резервные варианты без аутентификации.
function buildCandidates() {
  return [...new Set([
    ENV_URI,
    `mongodb://localhost:27017/${DB_NAME}?replicaSet=rs0`,
    `mongodb://localhost:27017/${DB_NAME}`,
  ])];
}

function hideCredentials(uri) {
  return uri.replace(/\/\/[^@/]+@/, '//***@');
}

function userNameFromUri(uri) {
  const match = uri.match(/\/\/([^:@/]+)(?::[^@/]*)?@/);
  return match ? match[1] : 'без аутентификации';
}

async function openClient() {
  let lastErr;
  for (const uri of buildCandidates()) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 3000,
      heartbeatFrequencyMS: 2000,
    });

    // События периодических проверок доступности (heartbeat).
    client.on('serverHeartbeatSucceeded', () => {
      console.log(`[HEARTBEAT] Успешно: ${new Date().toISOString()}`);
    });
    client.on('serverHeartbeatFailed', (event) => {
      console.log(`[HEARTBEAT] Ошибка: ${(event.failure && event.failure.message) || 'нет связи'}`);
    });

    try {
      await client.connect();
      await client.db(DB_NAME).command({ ping: 1 });
      console.log(`✔ Подключение установлено (${hideCredentials(uri)})`);
      return { client, uri };
    } catch (err) {
      lastErr = err;
      await client.close().catch(() => {});
    }
  }
  throw lastErr;
}

async function showConnectionError() {
  console.log('\n=== Ошибка подключения (неверный URI) ===');
  const badUri = 'mongodb://student:wrong-password@localhost:27017/bbmo_01_23?authSource=admin';
  const client = new MongoClient(badUri, { serverSelectionTimeoutMS: 2000 });
  try {
    await client.connect();
    await client.db(DB_NAME).command({ ping: 1 });
    console.log('⚠ Неожиданно удалось подключиться — проверьте настройки БД');
  } catch (err) {
    console.log(`✖ Ошибка подключения: ${err.message || err}`);
  } finally {
    await client.close().catch(() => {});
  }
}

async function main() {
  console.log('=== Подключение к MongoDB ===');

  let client;
  let uri;
  try {
    ({ client, uri } = await openClient());
  } catch (err) {
    console.log(`✖ Не удалось подключиться к MongoDB: ${err.message || err}`);
    console.log('⚠ Убедитесь, что MongoDB запущена (mongod --replSet rs0) и доступна на localhost:27017');
    await showConnectionError();
    process.exitCode = 1;
    return;
  }

  try {
    const db = client.db(DB_NAME);

    // Версия сервера.
    const buildInfo = await db.command({ buildInfo: 1 });
    console.log(`Версия MongoDB: ${buildInfo.version}`);
    console.log(`База данных: ${DB_NAME}`);
    console.log(`Пользователь: ${userNameFromUri(uri)}`);

    console.log('\n=== Информация о сервере ===');

    // Список баз данных.
    const { databases } = await client.db('admin').listDatabases();
    console.log('Список БД:');
    for (const database of databases) {
      console.log(`  - ${database.name}`);
    }

    // Список коллекций текущей БД.
    const collections = await db.listCollections().toArray();
    console.log(`\nКоллекции в ${DB_NAME}:`);
    if (collections.length === 0) {
      console.log('  (пусто — БД создана лениво)');
    } else {
      for (const coll of collections) {
        console.log(`  - ${coll.name}`);
      }
    }

    console.log('\n=== Heartbeat ===');
    console.log('Ожидание событий serverHeartbeat (автоматическое переподключение включено)...');
    await sleep(5000);
    console.log('✔ Соединение стабильно');
  } finally {
    await client.close();
    console.log('\n✖ Соединение закрыто');
  }

  await showConnectionError();
}

main().catch((err) => {
  console.error(`✖ Непредвиденная ошибка: ${err.message || err}`);
  process.exitCode = 1;
});
