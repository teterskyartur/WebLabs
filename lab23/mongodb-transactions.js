#!/usr/bin/env node
'use strict';

// Лабораторная работа № 23. Задание 4 (Сложный уровень)
// Транзакции, реплика-сет, Change Streams и Read Preference.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { MongoClient } = require('mongodb');

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';
const ENV_URI = process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}?replicaSet=rs0`;
const COLLECTION = 'students';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildCandidates() {
  return [...new Set([
    ENV_URI,
    `mongodb://localhost:27017/${DB_NAME}?replicaSet=rs0`,
    `mongodb://localhost:27017/${DB_NAME}`,
  ])];
}

async function connect() {
  let lastErr;
  for (const uri of buildCandidates()) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
    try {
      await client.connect();
      await client.db(DB_NAME).command({ ping: 1 });
      return { client, uri };
    } catch (err) {
      lastErr = err;
      await client.close().catch(() => {});
    }
  }
  throw lastErr;
}

async function replicaInfo(client) {
  console.log('=== Реплика-сет ===');
  const admin = client.db('admin');
  try {
    const status = await admin.command({ replSetGetStatus: 1 });
    console.log(`✔ Реплика-сет: ${status.set}`);
    const primary = status.members.find((m) => m.stateStr === 'PRIMARY');
    const secondaries = status.members.filter((m) => m.stateStr === 'SECONDARY');
    console.log(`✔ Primary: ${primary ? primary.name : 'не найден'}`);
    if (secondaries.length === 0) {
      console.log('✔ Вторичные: нет (один узел)');
    } else {
      console.log(`✔ Вторичные: ${secondaries.map((m) => m.name).join(', ')}`);
    }
    return true;
  } catch (err) {
    // Fallback: команда hello содержит имя реплика-сета.
    try {
      const hello = await client.db(DB_NAME).command({ hello: 1 });
      if (hello.setName) {
        console.log(`✔ Реплика-сет: ${hello.setName}`);
        console.log(`✔ Primary: ${hello.primary || hello.me}`);
        const hosts = (hello.hosts || []).filter((h) => h !== (hello.primary || hello.me));
        console.log(hosts.length ? `✔ Вторичные: ${hosts.join(', ')}` : '✔ Вторичные: нет (один узел)');
      } else {
        console.log('⚠ Сервер запущен без реплика-сета (standalone) — транзакции и Change Streams недоступны');
      }
    } catch (inner) {
      console.log(`⚠ Не удалось получить статус реплика-сета: ${inner.message || inner}`);
    }
    return false;
  }
}

async function successfulTransaction(client) {
  console.log('\n=== Транзакция (успех) ===');
  const students = client.db(DB_NAME).collection(COLLECTION);
  const session = client.startSession();
  try {
    console.log('[SESSION] Начало');
    session.startTransaction();
    console.log('[BEGIN] Транзакция начата');

    const ivan = await students.insertOne(
      { name: 'Иван', group_name: GROUP, course: 1, grade: 4.5, email: 'ivan.tx@example.com' },
      { session },
    );
    console.log('[INSERT] Студент 1: Иван');

    await students.insertOne(
      { name: 'Мария', group_name: GROUP, course: 2, grade: 4.2, email: 'maria.tx@example.com' },
      { session },
    );
    console.log('[INSERT] Студент 2: Мария');

    await students.updateOne({ _id: ivan.insertedId }, { $set: { grade: 4.8 } }, { session });
    console.log('[UPDATE] Студент 1: grade=4.8');

    await session.commitTransaction();
    console.log('[COMMIT] Транзакция зафиксирована');
    console.log('✔ Данные сохранены');
  } catch (err) {
    await session.abortTransaction().catch(() => {});
    console.log('[ABORT] Транзакция отменена');
    console.log(`✖ Ошибка: ${err.message || err}`);
  } finally {
    await session.endSession();
  }
}

async function abortedTransaction(client) {
  console.log('\n=== Транзакция (откат) ===');
  const students = client.db(DB_NAME).collection(COLLECTION);
  const session = client.startSession();
  try {
    session.startTransaction();
    console.log('[BEGIN] Транзакция начата');

    await students.insertOne({ _id: 'petr-tx', name: 'Пётр', group_name: GROUP, course: 1, grade: 3.5 }, { session });
    console.log('[INSERT] Студент 3: Петр');

    // Повторная вставка того же _id → ошибка дубликата.
    await students.insertOne({ _id: 'petr-tx', name: 'Пётр', group_name: GROUP, course: 1, grade: 3.5 }, { session });
    console.log('[INSERT] Студент 3 (дубликат): вставлен (неожиданно)');

    await session.commitTransaction();
    console.log('[COMMIT] Транзакция зафиксирована');
  } catch (err) {
    console.log(`[INSERT] Студент 3 (дубликат): ✖ ${err.code || ''} ${err.message || err}`.trim());
    await session.abortTransaction().catch(() => {});
    console.log('[ABORT] Транзакция отменена');
  } finally {
    await session.endSession();
  }

  const petr = await students.findOne({ _id: 'petr-tx' });
  const total = await students.countDocuments({});
  console.log('✔ Данные не сохранены');
  console.log(`Проверка: студентов в БД = ${total} (Петр ${petr ? 'найден — ОШИБКА' : 'не добавлен'})`);
}

async function changeStreamSection(client) {
  console.log('\n=== Change Streams ===');
  const students = client.db(DB_NAME).collection(COLLECTION);

  let changeStream;
  try {
    changeStream = students.watch();
  } catch (err) {
    console.log(`✖ Change Streams недоступны: ${err.message || err}`);
    console.log('⚠ Требуется реплика-сет (mongod --replSet rs0).');
    return;
  }

  console.log('[WATCH] Отслеживание коллекции students');

  const mutator = (async () => {
    await sleep(500);
    await students.insertOne({ name: 'Анна', group_name: GROUP, course: 3, grade: 4.0 });
    await students.updateOne({ name: 'Анна' }, { $set: { grade: 5.0 } });
    await students.deleteOne({ name: 'Анна' });
  })();

  let events = 0;
  try {
    for await (const change of changeStream) {
      const doc = change.fullDocument || change.documentKey || {};
      console.log(`[CHANGE] ${change.operationType}: ${JSON.stringify(doc)}`);
      events++;
      if (events >= 3) break;
    }
  } catch (err) {
    console.log(`✖ Ошибка Change Stream: ${err.message || err}`);
  } finally {
    await changeStream.close().catch(() => {});
    console.log('[WATCH] Stream закрыт');
  }

  await mutator.catch(() => {});
}

async function readPreferenceSection(uri) {
  console.log('\n=== Read Preference ===');
  const preferences = ['primary', 'primaryPreferred', 'secondary', 'secondaryPreferred', 'nearest'];

  for (const preference of preferences) {
    const client = new MongoClient(uri, { readPreference: preference, serverSelectionTimeoutMS: 3000 });
    try {
      await client.connect();
      const start = Date.now();
      await client.db(DB_NAME).collection(COLLECTION).findOne({});
      console.log(`${preference.padEnd(20)}: ${Date.now() - start} мс`);
    } catch (err) {
      console.log(`${preference.padEnd(20)}: ✖ ${err.message || err}`);
    } finally {
      await client.close().catch(() => {});
    }
  }
}

async function main() {
  let client;
  let uri;
  try {
    ({ client, uri } = await connect());
  } catch (err) {
    console.log(`✖ Не удалось подключиться к MongoDB: ${err.message || err}`);
    console.log('⚠ Запустите MongoDB (монго с --replSet rs0) и повторите попытку.');
    process.exitCode = 1;
    return;
  }

  try {
    const students = client.db(DB_NAME).collection(COLLECTION);
    await students.deleteMany({}).catch(() => {});

    await replicaInfo(client);
    await successfulTransaction(client);
    await abortedTransaction(client);
    await changeStreamSection(client);
  } catch (err) {
    console.log(`✖ Ошибка при выполнении операций: ${err.message || err}`);
    process.exitCode = 1;
  } finally {
    await client.close();
  }

  await readPreferenceSection(uri);
}

main().catch((err) => {
  console.error(`✖ Непредвиденная ошибка: ${err.message || err}`);
  process.exitCode = 1;
});
