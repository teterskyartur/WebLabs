'use strict';

// Middleware: обработка ошибок.

module.exports = async function errorMiddleware(ctx, next) {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: 'Не найдено', status: 404 };
    }
  } catch (err) {
    const status = err.status || 500;
    ctx.status = status;
    ctx.body = {
      error: err.message || 'Внутренняя ошибка сервера',
      status,
    };
    if (err.errors) ctx.body.details = err.errors;

    if (status >= 500) {
      console.error(`[ERROR] ${ctx.method} ${ctx.path}: ${err.message}`);
    }
  }
};
