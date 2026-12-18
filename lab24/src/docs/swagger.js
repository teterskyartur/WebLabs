'use strict';

// Генерация OpenAPI-спецификации из JSDoc-комментариев контроллеров (swagger-jsdoc).
// Swagger UI отдаётся HTML-страницей с подключением через CDN (unpkg),
// т.к. swagger-ui-express специфичен для Express и не подходит для Koa.

const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const config = require('../config');

const spec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Лабораторная работа №24 — REST API (Koa.js + MongoDB)',
      version: '1.0.0',
      description: `REST API для работы с пользователями.\n\nСтудент: ${config.FIO}\nГруппа: ${config.GROUP}\nВариант: ${config.VARIANT}`,
    },
    servers: [{ url: `http://localhost:${config.PORT}` }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    tags: [
      { name: 'Users', description: 'Пользователи' },
      { name: 'Auth', description: 'Аутентификация' },
      { name: 'Admin', description: 'Администрирование' },
      { name: 'System', description: 'Мониторинг и служебные эндпоинты' },
    ],
  },
  apis: [
    // swagger-jsdoc использует glob — на Windows пути должны быть с прямыми слэшами.
    path.join(__dirname, '..', 'controllers', '*.js').replace(/\\/g, '/'),
    path.join(__dirname, '..', 'routes', '*.js').replace(/\\/g, '/'),
  ],
});

function specJson(ctx) {
  ctx.body = spec;
}

// HTML-страница Swagger UI через CDN (unpkg).
function swaggerHtml(ctx) {
  ctx.type = 'html';
  ctx.body = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ЛР24 — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis],
      });
    };
  </script>
</body>
</html>`;
}

module.exports = { spec, specJson, swaggerHtml };
