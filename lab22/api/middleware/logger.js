// Логирование HTTP-запросов и SQL-запросов.
'use strict';

const config = require('../config');

function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// Middleware логирования входящих запросов
async function requestLogger(ctx, next) {
  const start = Date.now();
  await next();
  console.log(`[${now()}] [${config.GROUP}] ${ctx.method} ${ctx.path} → ${ctx.status} (${Date.now() - start}ms)`);
}

// Логирование SQL-запроса в формате: [время] [группа] SQL (мс)
function logSql(sql, ms, err) {
  const oneLine = String(sql).replace(/\s+/g, ' ').trim().slice(0, 120);
  const suffix = err ? `ОШИБКА: ${err.code || err.message}` : `${ms}ms`;
  console.log(`[${now()}] [${config.GROUP}] ${oneLine} (${suffix})`);
}

module.exports = requestLogger;
module.exports.logSql = logSql;
module.exports.now = now;
