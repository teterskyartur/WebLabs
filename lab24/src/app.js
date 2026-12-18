'use strict';

// Сборка Koa-приложения (app.js).

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const helmet = require('koa-helmet');
const cors = require('@koa/cors');

const config = require('./config');
const routes = require('./routes');
const swagger = require('./docs/swagger');
const xGroup = require('./middleware/xGroupMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');
const loggerMiddleware = require('./middleware/loggerMiddleware');
const rateLimitMiddleware = require('./middleware/rateLimitMiddleware');

function buildApp() {
  const app = new Koa();
  app.proxy = true;

  // Заголовок X-Group на всех ответах.
  app.use(xGroup);
  // Централизованная обработка ошибок.
  app.use(errorMiddleware);
  // Безопасность и CORS (CSP отключён, чтобы работал Swagger UI с CDN).
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({
    origin: '*',
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['X-Group', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
  }));
  // Логирование и метрики.
  app.use(loggerMiddleware);
  // Разбор тела запроса.
  app.use(bodyParser());
  // Ограничение частоты запросов.
  app.use(rateLimitMiddleware);

  // Корневая страница.
  app.use(async (ctx, next) => {
    if (ctx.method === 'GET' && ctx.path === '/') {
      ctx.type = 'html';
      ctx.body = `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>Лабораторная работа №24</title></head>
<body>
  <h1>Лабораторная работа №24</h1>
  <p>REST API на Koa.js + MongoDB</p>
  <p>Студент: ${config.FIO}</p>
  <p>Группа: ${config.GROUP}</p>
  <p>Вариант: ${config.VARIANT}</p>
  <ul>
    <li><a href="/api-docs">Swagger UI</a></li>
    <li><a href="/api-docs.json">OpenAPI JSON</a></li>
    <li><a href="/health">Health</a></li>
    <li><a href="/metrics">Metrics</a></li>
    <li><a href="/api/users">GET /api/users</a></li>
  </ul>
</body>
</html>`;
      return;
    }
    await next();
  });

  // Документация Swagger.
  app.use(async (ctx, next) => {
    if (ctx.method === 'GET' && ctx.path === '/api-docs.json') return swagger.specJson(ctx);
    if (ctx.method === 'GET' && ctx.path === '/api-docs') return swagger.swaggerHtml(ctx);
    await next();
  });

  // Маршруты API.
  routes.apply(app);

  return app;
}

module.exports = { buildApp };
