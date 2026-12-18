#!/usr/bin/env node
'use strict';

// Лабораторная работа № 23. Задание 2 (Средний уровень)
// CRUD-операции в MongoDB: INSERT, SELECT, UPDATE, DELETE, проекции.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { MongoClient, ObjectId } = require('mongodb');

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';
const ENV_URI = process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}`;
const COLLECTION = 'students';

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

// Компактное представление документа для вывода.
function fmt(doc) {
  return `  { _id: ${doc._id}, name: "${doc.name}", group: "${doc.group_name}", grade: ${doc.grade} }`;
}

function seedStudents() {
  const names = [
    'Иван Иванов', 'Мария Петрова', 'Пётр Сидоров', 'Анна Кузнецова', 'Олег Смирнов',
    'Елена Волкова', 'Дмитрий Морозов', 'Ольга Новикова', 'Сергей Фёдоров', 'Татьяна Егорова',
  ];
  const groups = ['478', '478', '479', '478', '480', '478', '479', '480', '478', '479'];
  const courses = [1, 2, 2, 3, 1, 4, 2, 3, 1, 2];
  const grades = [4.5, 3.8, 4.2, 2.5, 4.8, 3.1, 4.0, 2.0, 4.6, 2.8];

  return names.map((name, i) => ({
    name,
    group_name: groups[i],
    course: courses[i],
    grade: grades[i],
    created_at: new Date(),
  }));
}

async function main() {
  console.log('=== Коллекция students (группа ' + GROUP + ') ===');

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

    // Чистый старт для воспроизводимого вывода.
    await students.drop().catch(() => {});
    // Индекс по group_name.
    await students.createIndex({ group_name: 1 });

    const data = seedStudents();

    // --- INSERT ---
    console.log('\n--- INSERT ---');
    const oneResult = await students.insertOne(data[0]);
    console.log(`✔ Вставлен: insertedId=${oneResult.insertedId}`);

    const manyResult = await students.insertMany(data.slice(1, 4));
    console.log(`✔ Вставлено ${manyResult.insertedCount} документа: insertedIds=${JSON.stringify(manyResult.insertedIds)}`);

    const restResult = await students.insertMany(data.slice(4));
    console.log(`✔ Дозагружено ${restResult.insertedCount} документов (всего 10)`);

    // --- SELECT ---
    console.log('\n--- SELECT ---');

    const all = await students.find({}).toArray();
    console.log(`Все документы (${all.length}):`);
    all.forEach((doc) => console.log(fmt(doc)));

    const byGroup = await students.find({ group_name: GROUP }).toArray();
    console.log(`\nС фильтром по группе ${GROUP} (${byGroup.length}):`);
    byGroup.forEach((doc) => console.log(fmt(doc)));

    const sorted = await students.find({}).sort({ grade: -1 }).limit(5).toArray();
    console.log('\nС сортировкой по grade (TOP-5):');
    sorted.forEach((doc) => console.log(fmt(doc)));

    const paged = await students.find({}).sort({ grade: -1 }).skip(2).limit(3).toArray();
    console.log('\nС пагинацией (skip=2, limit=3):');
    paged.forEach((doc) => console.log(fmt(doc)));

    const found = await students.findOne({ _id: oneResult.insertedId });
    console.log('\nfindOne по _id:');
    console.log(fmt(found));

    const projected = await students
      .find({}, { projection: { name: 1, grade: 1, _id: 0 } })
      .limit(4)
      .toArray();
    console.log('\nС проекцией (только name, grade):');
    projected.forEach((doc) => console.log(`  { name: "${doc.name}", grade: ${doc.grade} }`));

    // --- UPDATE ---
    console.log('\n--- UPDATE ---');
    const updOne = await students.updateOne(
      { name: 'Иван Иванов' },
      { $set: { grade: 4.9, updated_at: new Date() } },
    );
    console.log(`✔ updateOne ($set grade): matchedCount=${updOne.matchedCount}, modifiedCount=${updOne.modifiedCount}`);

    const updMany = await students.updateMany(
      { group_name: GROUP },
      { $inc: { course: 1 } },
    );
    console.log(`✔ updateMany (group=${GROUP}, $inc: course+1): matchedCount=${updMany.matchedCount}, modifiedCount=${updMany.modifiedCount}`);

    const pushRes = await students.updateOne(
      { name: 'Мария Петрова' },
      { $push: { achievements: 'Олимпиада' }, $unset: { legacy: '' } },
    );
    console.log(`✔ updateOne ($push achievements, $unset legacy): matchedCount=${pushRes.matchedCount}`);

    // --- DELETE ---
    console.log('\n--- DELETE ---');
    const delOne = await students.deleteOne({ name: 'Татьяна Егорова' });
    console.log(`✔ deleteOne: deletedCount=${delOne.deletedCount}`);

    const delMany = await students.deleteMany({ grade: { $lt: 3 } });
    console.log(`✔ deleteMany (grade < 3): deletedCount=${delMany.deletedCount}`);

    const remaining = await students.countDocuments();
    console.log(`\nОсталось документов: ${remaining}`);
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
