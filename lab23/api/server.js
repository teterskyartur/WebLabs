#!/usr/bin/env node
'use strict';

// Лабораторная работа № 23. Задание 5 (Экспертный уровень)
// DAO + REST API на Koa.js с транзакциями, агрегациями, Change Streams и метриками.

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const config = require('./config');
const db = require('./config/db');
const dao = require('./dao/studentDao');

const errorMiddleware = require('./middleware/error');
const loggerMiddleware = require('./middleware/logger');
const dbMiddleware = require('./middleware/db');

const router = require('./routes');
const changeStream = require('./streams/changeStream');
const wsServer = require('./streams/wsServer');

const FIRST_NAMES = ['Иван', 'Мария', 'Пётр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга', 'Сергей', 'Татьяна'];
const LAST_NAMES = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Волкова', 'Морозов', 'Новикова', 'Фёдоров', 'Егорова'];

async function seedIfEmpty() {
  const count = await dao.count();
  if (count > 0) return;
  const items = [];
  for (let i = 0; i < 30; i++) {
    items.push({
      name: `${LAST_NAMES[i % LAST_NAMES.length]} ${FIRST_NAMES[i % FIRST_NAMES.length]}`,
      group_name: config.GROUPS[i % config.GROUPS.length],
      course: (i % 4) + 1,
      grade: Math.round((2.6 + Math.random() * 2.3) * 10) / 10,
      email: `seed${i}@example.com`,
    });
  }
  const result = await dao.batchCreate(items);
  console.log(`[INFO] Загружено начальных документов: ${result.insertedCount}`);
}

function buildApp() {
  const app = new Koa();

  app.use(errorMiddleware);
  app.use(loggerMiddleware);
  app.use(bodyParser());
  app.use(dbMiddleware);

  app.use(router.routes()).use(router.allowedMethods());

  return app;
}

async function main() {
  try {
    await db.connect();
  } catch (err) {
    console.log(`✖ Не удалось подключиться к MongoDB: ${err.message || err}`);
    console.log('⚠ Запустите MongoDB и повторите попытку.');
    process.exitCode = 1;
    return;
  }

  await db.ensureSchema();
  await seedIfEmpty();

  // WebSocket для уведомлений клиентов.
  const wss = wsServer.start();
  wss.on('error', (err) => console.error(`[WS] Ошибка: ${err.message}`));

  // Change Streams → WebSocket.
  changeStream.bus.on('change', (event) => {
    console.log(`[CHANGE] ${event.operationType}: ${JSON.stringify(event.documentKey)}`);
    wsServer.broadcast(event);
  });
  changeStream.start();

  const app = buildApp();
  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] Koa-сервер на порту ${config.PORT}`);
    console.log(`[INFO] Студент: ${config.FIO}, группа ${config.GROUP}, вариант ${config.VARIANT}`);
  });

  const shutdown = async () => {
    console.log('\n[INFO] Остановка сервера...');
    server.close();
    wsServer.stop();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(`✖ Непредвиденная ошибка: ${err.message || err}`);
  process.exitCode = 1;
});
