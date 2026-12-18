'use strict';

// Middleware аутентификации и авторизации (JWT + роли).

const jwt = require('jsonwebtoken');
const config = require('../config');

function extractToken(ctx) {
  const header = ctx.get('Authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

// Проверка JWT: внедряет ctx.user. 401 без токена/при неверном или истёкшем токене.
async function requireAuth(ctx, next) {
  const token = extractToken(ctx);
  if (!token) {
    ctx.status = 401;
    ctx.body = { error: 'Unauthorized', status: 401, details: 'Требуется заголовок Authorization: Bearer <token>' };
    return;
  }
  try {
    ctx.user = jwt.verify(token, config.JWT_SECRET);
  } catch (err) {
    ctx.status = 401;
    if (err.name === 'TokenExpiredError') {
      ctx.body = { error: 'Unauthorized', status: 401, code: 'token_expired', details: 'Токен истёк, обновите токен через /api/auth/refresh' };
    } else {
      ctx.body = { error: 'Unauthorized', status: 401, code: 'invalid_token', details: 'Недействительный токен' };
    }
    return;
  }
  await next();
}

// Необязательная аутентификация: токен проверяется, но отсутствие не блокирует.
async function optionalAuth(ctx, next) {
  const token = extractToken(ctx);
  if (token) {
    try {
      ctx.user = jwt.verify(token, config.JWT_SECRET);
    } catch (_) {
      ctx.user = null;
    }
  }
  await next();
}

// Требование роли. Без пользователя → 401, недостаточно прав → 403.
function requireRole(...roles) {
  return async (ctx, next) => {
    if (!ctx.user) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized', status: 401 };
      return;
    }
    if (!roles.includes(ctx.user.role)) {
      ctx.status = 403;
      ctx.body = { error: `Forbidden: ${roles.join('/')} role required`, status: 403 };
      return;
    }
    await next();
  };
}

module.exports = { requireAuth, optionalAuth, requireRole, extractToken };
