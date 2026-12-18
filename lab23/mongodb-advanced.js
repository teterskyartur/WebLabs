#!/usr/bin/env node
'use strict';

// Лабораторная работа № 23. Задание 3 (Продвинутый уровень)
// Курсоры, агрегации, потоковая обработка, индексы и текстовый поиск.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { MongoClient } = require('mongodb');

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';
const ENV_URI = process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}`;
const COLLECTION = 'students';
const GROUPS_COLLECTION = 'groups';
const TOTAL_DOCS = 50000; // для наглядности и скорости

const FIRST_NAMES = ['Иван', 'Мария', 'Пётр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга', 'Сергей', 'Татьяна'];
const LAST_NAMES = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Волкова', 'Морозов', 'Новикова', 'Фёдоров', 'Егорова'];
const GROUPS = ['478', '479', '480'];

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
      return client;
    } catch (err) {
      lastErr = err;
      await client.close().catch(() => {});
    }
  }
  throw lastErr;
}

function chunk(array, size) {
  const result = [];
  for (let i = 0; i < array.length; i += size) result.push(array.slice(i, i + size));
  return result;
}

async function generateData(students, groups) {
  console.log(`Генерация ${TOTAL_DOCS} документов...`);
  const start = Date.now();

  await students.drop().catch(() => {});
  await groups.drop().catch(() => {});

  await groups.insertMany(GROUPS.map((g) => ({ group_name: g, curator: `Куратор группы ${g}` })));

  const batchSize = 5000;
  let batch = [];
  for (let i = 0; i < TOTAL_DOCS; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = LAST_NAMES[i % LAST_NAMES.length];
    batch.push({
      name: `${lastName} ${firstName}`,
      group_name: GROUPS[i % GROUPS.length],
      course: (i % 4) + 1,
      grade: Math.round((2 + Math.random() * 3) * 10) / 10,
      email: `student${i}@example.com`,
      created_at: new Date(),
    });
    if (batch.length === batchSize) {
      await students.insertMany(batch);
      batch = [];
    }
  }
  if (batch.length) await students.insertMany(batch);

  console.log(`✔ Данные сгенерированы за ${((Date.now() - start) / 1000).toFixed(2)} сек`);
}

async function cursorSection(students) {
  console.log('\n=== Курсоры ===');

  // Итерация через for await со сэмплированием памяти.
  console.log('Итерация через for await:');
  let peak = process.memoryUsage().heapUsed;
  let count = 0;
  const startIter = Date.now();
  const cursor = students.find({}).batchSize(1000);
  for await (const _doc of cursor) {
    count++;
    if (count % 5000 === 0) {
      const used = process.memoryUsage().heapUsed;
      if (used > peak) peak = used;
    }
  }
  const iterSec = (Date.now() - startIter) / 1000;
  console.log(`  Получено ${count} документов за ${iterSec.toFixed(2)} сек`);
  console.log(`  Пик памяти: ${(peak / 1024 / 1024).toFixed(1)} МБ`);

  // Демонстрация cursor.next() — чтение по одному.
  const single = students.find({}).batchSize(1);
  const first = await single.next();
  console.log(`  cursor.next(): первый документ = ${first ? first.name : 'нет'}`);
  await single.close();

  // Через toArray() — вся выборка грузится в память.
  console.log('\nЧерез toArray():');
  const before = process.memoryUsage().heapUsed;
  const arr = await students.find({}).toArray();
  const after = process.memoryUsage().heapUsed;
  console.log(`  Загружено ${arr.length} документов`);
  console.log(`  ⚠ Память на выборку: ~${((after - before) / 1024 / 1024).toFixed(1)} МБ`);
  console.log('  ✖ Опасно: toArray() загружает всё в память — для больших коллекций используйте курсор.');
}

async function aggregationSection(students) {
  console.log('\n=== Агрегации ===');

  const avgByGroup = await students.aggregate([
    { $group: { _id: '$group_name', avgGrade: { $avg: '$grade' } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, group_name: '$_id', avgGrade: { $round: ['$avgGrade', 2] } } },
  ]).toArray();
  console.log('Средний балл по группам:');
  avgByGroup.forEach((row) => console.log(`  ${row.group_name}: ${row.avgGrade}`));

  const byCourse = await students.aggregate([
    { $group: { _id: '$course', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]).toArray();
  console.log('\nКоличество по курсам:');
  byCourse.forEach((row) => console.log(`  ${row._id} курс: ${row.count}`));

  const top = await students.aggregate([
    { $sort: { grade: -1 } },
    { $limit: 10 },
    { $project: { _id: 0, name: 1, group_name: 1, grade: 1 } },
  ]).toArray();
  console.log('\nТоп-10 студентов по оценке:');
  top.forEach((row, i) => console.log(`  ${i + 1}. ${row.name} (${row.group_name}) — ${row.grade}`));

  const joined = await students.aggregate([
    { $group: { _id: '$group_name', students: { $sum: 1 } } },
    { $lookup: { from: GROUPS_COLLECTION, localField: '_id', foreignField: 'group_name', as: 'group' } },
    { $unwind: { path: '$group', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, group_name: '$_id', students: 1, curator: '$group.curator' } },
    { $sort: { group_name: 1 } },
  ]).toArray();
  console.log('\n$lookup (JOIN с groups):');
  joined.forEach((row) => console.log(`  { group_name: "${row.group_name}", students: ${row.students}, curator: "${row.curator}" }`));
}

async function indexSection(students) {
  console.log('\n=== Индексы ===');

  const idxSingle = await students.createIndex({ group_name: 1 });
  console.log(`✔ Создан индекс: ${idxSingle}`);
  const idxCompound = await students.createIndex({ group_name: 1, grade: -1 });
  console.log(`✔ Создан индекс: ${idxCompound}`);
  const idxUnique = await students.createIndex({ email: 1 }, { unique: true });
  console.log(`✔ Создан уникальный индекс: ${idxUnique}`);

  // explain() без индекса (принудительный collection scan) и с индексом.
  const noIndex = await students.find({ group_name: GROUP }).hint({ $natural: 1 }).explain('executionStats');
  const withIndex = await students.find({ group_name: GROUP }).explain('executionStats');

  const noStats = noIndex.executionStats;
  const withStats = withIndex.executionStats;

  console.log('\nexplain() без индекса:');
  console.log(`  executionTimeMillis: ${noStats.executionTimeMillis}`);
  console.log(`  totalDocsExamined: ${noStats.totalDocsExamined}`);

  console.log('\nexplain() с индексом:');
  console.log(`  executionTimeMillis: ${withStats.executionTimeMillis}`);
  console.log(`  totalDocsExamined: ${withStats.totalDocsExamined}`);

  if (withStats.executionTimeMillis > 0) {
    const speedup = (noStats.executionTimeMillis / withStats.executionTimeMillis).toFixed(1);
    console.log(`  ✔ Ускорение примерно в ${speedup} раз`);
  }
}

async function textSection(students) {
  console.log('\n=== Текстовый поиск ===');

  const idxText = await students.createIndex({ name: 'text' });
  console.log(`Создан текстовый индекс: ${idxText}`);

  const results = await students
    .find({ $text: { $search: 'Иван' } }, { projection: { name: 1, score: { $meta: 'textScore' } } })
    .sort({ score: { $meta: 'textScore' } })
    .limit(10)
    .toArray();

  const total = await students.countDocuments({ $text: { $search: 'Иван' } });
  console.log('find({ $text: { $search: "Иван" } }):');
  console.log(`  Найдено: ${total} документов`);
  if (results.length) {
    console.log(`  Топ-1: score=${results[0].score.toFixed(2)}, name="${results[0].name}"`);
  }
}

async function main() {
  let client;
  try {
    client = await connect();
  } catch (err) {
    console.log(`✖ Не удалось подключиться к MongoDB: ${err.message || err}`);
    console.log('⚠ Запустите MongoDB и повторите попытку.');
    process.exitCode = 1;
    return;
  }

  try {
    const db = client.db(DB_NAME);
    const students = db.collection(COLLECTION);
    const groups = db.collection(GROUPS_COLLECTION);

    await generateData(students, groups);
    await cursorSection(students);
    await aggregationSection(students);
    await indexSection(students);
    await textSection(students);
  } catch (err) {
    console.log(`✖ Ошибка при выполнении операций: ${err.message || err}`);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(`✖ Непредвиденная ошибка: ${err.message || err}`);
  process.exitCode = 1;
});
