'use strict';

// Middleware: заголовок X-Group на всех ответах API.

const config = require('../config');

module.exports = async function xGroupMiddleware(ctx, next) {
  ctx.set('X-Group', config.GROUP);
  await next();
};
