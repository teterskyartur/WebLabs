'use strict';

// Middleware: централизованная обработка ошибок.
// Формат ответа: { error, status, details? }

module.exports = async function errorMiddleware(ctx, next) {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: 'Маршрут не найден', status: 404 };
    }
  } catch (err) {
    const status = err.status || err.statusCode || 500;
    ctx.status = status;
    ctx.body = {
      error: err.message || 'Внутренняя ошибка сервера',
      status,
    };
    if (err.details) ctx.body.details = err.details;
    if (err.code) ctx.body.code = err.code;

    if (status >= 500) {
      console.error(`[ERROR] ${ctx.method} ${ctx.path}: ${err.message}`);
    }
  }
};
