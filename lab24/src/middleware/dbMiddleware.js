'use strict';

// Middleware: внедрение БД в контекст (ctx.db).
// Если соединение отсутствует — API возвращает 503 с понятным сообщением,
// при этом сам сервер продолжает работать (health/ready/metrics доступны).

const db = require('../db');

module.exports = async function dbMiddleware(ctx, next) {
  if (!db.isConnected()) {
    ctx.status = 503;
    ctx.body = {
      error: 'База данных недоступна',
      status: 503,
      details: 'Не удалось установить соединение с MongoDB. Проверьте, запущена ли БД и корректны ли параметры подключения в .env.',
    };
    return;
  }
  ctx.db = db.getDb();
  await next();
};
