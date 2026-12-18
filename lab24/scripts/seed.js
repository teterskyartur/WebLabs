#!/usr/bin/env node
'use strict';

// Скрипт наполнения БД начальными данными: node lab24/scripts/seed.js

const bcrypt = require('bcryptjs');
const db = require('../src/db');
const User = require('../src/models/user');
const config = require('../src/config');

const FIRST = ['Иван', 'Мария', 'Пётр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга'];
const LAST = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Волкова'];
const GROUPS = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];

async function main() {
  await db.connect();
  await db.ensureSchema();

  const adminPassword = await bcrypt.hash('admin123', 10);
  const existingAdmin = await User.findByEmail('admin@example.com');
  if (!existingAdmin) {
    await User.create({
      name: 'Администратор', email: 'admin@example.com', group_name: 'ББМО-01-23',
      age: 30, course: 1, role: 'admin', password: adminPassword,
    });
    console.log('[INFO] Создан admin@example.com (пароль: admin123)');
  }

  const count = await User.count({ deleted_at: null });
  if (count >= 20) {
    console.log(`[INFO] В коллекции уже ${count} пользователей — наполнение пропущено`);
    await db.close();
    return;
  }

  const items = [];
  for (let i = 0; i < 30; i++) {
    items.push({
      name: `${LAST[i % LAST.length]} ${FIRST[i % FIRST.length]}`,
      email: `seed${Date.now()}_${i}@example.com`,
      group_name: GROUPS[i % GROUPS.length],
      age: 17 + (i % 10),
      course: (i % 4) + 1,
      role: 'user',
    });
  }
  const userService = require('../src/services/userService');
  const result = await userService.importData(items);
  console.log(`[INFO] Загружено пользователей: ${result.imported}, ошибок: ${result.failed.length}`);

  await db.close();
}

main().catch((err) => {
  console.error(`[ERROR] Ошибка наполнения БД: ${err.message || err}`);
  process.exitCode = 1;
});
