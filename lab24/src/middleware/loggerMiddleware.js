'use strict';

// Middleware: логирование запросов и сбор метрик.

const metrics = require('../services/metricsService');
const config = require('../config');

function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

module.exports = async function loggerMiddleware(ctx, next) {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;

  metrics.record({ method: ctx.method, path: ctx.path, status: ctx.status, ms });
  console.log(`[${now()}] [INFO] Группа: ${config.GROUP} ${ctx.method} ${ctx.path} ${ctx.status} (${ms}ms)`);
};
