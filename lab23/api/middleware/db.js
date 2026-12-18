'use strict';

// Middleware: проверка доступности БД.

const db = require('../config/db');

module.exports = async function dbMiddleware(ctx, next) {
  db.getDb(); // бросит ошибку, если соединение не установлено
  await next();
};
