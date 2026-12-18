// Централизованная обработка ошибок с маппингом кодов MySQL в HTTP-статусы.
'use strict';

const metrics = require('../services/metricsService');

// Маппинг ошибок MySQL/сети в HTTP-статусы
const ERROR_STATUS_MAP = {
  ER_DUP_ENTRY: 409, // Conflict
  ER_NO_REFERENCED_ROW: 400, // Bad Request
  ER_NO_REFERENCED_ROW_2: 400,
  ER_ROW_IS_REFERENCED_2: 400,
  ER_BAD_NULL_ERROR: 400,
  ER_PARSE_ERROR: 400,
  VALIDATION_ERROR: 400,
  ECONNREFUSED: 503, // Service Unavailable
  PROTOCOL_CONNECTION_LOST: 503,
  ETIMEDOUT: 503,
};

// Извлекаем код ошибки (на Windows драйвер может вернуть AggregateError с пустым message)
function resolveCode(err) {
  const codes = [];
  if (err && err.code) codes.push(err.code);
  if (err && Array.isArray(err.errors)) {
    for (const e of err.errors) if (e && e.code) codes.push(e.code);
  }
  if (codes.includes('ECONNREFUSED')) return 'ECONNREFUSED';
  return codes[0] || 'INTERNAL_ERROR';
}

module.exports = async (ctx, next) => {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: 'Маршрут не найден', code: 'NOT_FOUND', status: 404 };
    }
  } catch (err) {
    metrics.recordError();
    const code = resolveCode(err);
    const status = ERROR_STATUS_MAP[code] || err.status || 500;
    let message = err.message || '';
    if (!message && code === 'ECONNREFUSED') message = 'Сервер MySQL недоступен';
    ctx.status = status;
    ctx.body = {
      error: message || 'Внутренняя ошибка сервера',
      code,
      status,
    };
    console.error(`[ERROR] ${code} ${message}`);
  }
};
