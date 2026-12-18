'use strict';

// Middleware: простой in-memory rate limiting (без внешних зависимостей).
// Лимит: 100 запросов в минуту на IP.

const config = require('../config');

const hits = new Map(); // ip -> { count, resetAt }

function sweep(now) {
  for (const [ip, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(ip);
  }
}

module.exports = function rateLimitMiddleware(ctx, next) {
  const now = Date.now();
  const ip = ctx.ip || ctx.request.ip || 'unknown';

  if (hits.size > 1000) sweep(now);

  let entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + config.RATE_LIMIT_WINDOW_MS };
    hits.set(ip, entry);
  }
  entry.count++;

  ctx.set('X-RateLimit-Limit', String(config.RATE_LIMIT_MAX));
  ctx.set('X-RateLimit-Remaining', String(Math.max(0, config.RATE_LIMIT_MAX - entry.count)));

  if (entry.count > config.RATE_LIMIT_MAX) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    ctx.set('Retry-After', String(retryAfter));
    ctx.status = 429;
    ctx.body = { error: 'Слишком много запросов', status: 429, details: `Повторите через ${retryAfter} с` };
    return;
  }

  return next();
};

module.exports._reset = () => hits.clear();
