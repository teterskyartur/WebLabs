#!/usr/bin/env node
'use strict';

// Лабораторная работа № 24. Единая точка входа.
// Запускает Koa-приложение и WebSocket-сервер, подключается к MongoDB.
// Сервер не падает при недоступности БД — API отдаёт 503 с понятным сообщением.

const config = require('./src/config');
const db = require('./src/db');
const { buildApp } = require('./src/app');
const routes = require('./src/routes');
const wsServer = require('./src/ws/wsServer');
const changeStream = require('./src/ws/changeStream');

async function seedIfEmpty() {
  const User = require('./src/models/user');
  const count = await User.count({ deleted_at: null });
  if (count > 0) return;

  const bcrypt = require('bcryptjs');
  const adminPassword = await bcrypt.hash('admin123', 10);
  await User.create({
    name: 'Администратор',
    email: 'admin@example.com',
    group_name: 'ББМО-01-23',
    age: 30,
    course: 1,
    role: 'admin',
    password: adminPassword,
  });
  console.log('[INFO] Создан пользователь admin@example.com (пароль: admin123)');
}

async function main() {
  let dbReady = false;
  try {
    await db.connect();
    await db.ensureSchema();
    await seedIfEmpty();
    dbReady = true;
  } catch (err) {
    console.error(`[ERROR] Не удалось подключиться к MongoDB: ${err.message || err}`);
    console.error('[ERROR] Проверьте, запущена ли MongoDB и верны ли параметры в lab24/.env.');
    console.error('[WARN] Сервер запустится без БД — эндпоинты API будут отвечать 503.');
  }

  if (dbReady) {
    const wss = wsServer.start();
    wss.on('error', (err) => console.error(`[WS] Ошибка: ${err.message}`));

    changeStream.bus.on('change', (event) => {
      console.log(`[CHANGE] ${event.operationType}: ${JSON.stringify(event.documentKey)}`);
      wsServer.broadcast(event);
    });
    changeStream.start();
  }

  const app = buildApp();
  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] Koa-сервер на порту ${config.PORT}`);
    console.log(`[INFO] Группа: ${config.GROUP}`);
    console.log(`[INFO] Студент: ${config.FIO}, вариант ${config.VARIANT}`);
    console.log(`[INFO] Swagger: http://localhost:${config.PORT}/api-docs`);
    console.log(`[INFO] Metrics: http://localhost:${config.PORT}/metrics`);
    console.log(`[INFO] Health: http://localhost:${config.PORT}/health`);
    console.log('[INFO] Зарегистрированные маршруты:');
    for (const route of routes.listRoutes()) {
      console.log(`        ${route}`);
    }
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
  console.error(`[ERROR] Непредвиденная ошибка: ${err.message || err}`);
  process.exitCode = 1;
});
