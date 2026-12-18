'use strict';

// Сборка всех маршрутов приложения.

const Router = require('@koa/router');

const usersRouter = require('./users');
const authRouter = require('./auth');
const adminRouter = require('./admin');
const systemRouter = require('./system');

const routers = [systemRouter, usersRouter, authRouter, adminRouter];

// Возвращает список зарегистрированных маршрутов (для вывода при старте).
function listRoutes() {
  const routes = [];
  for (const router of routers) {
    for (const layer of router.stack) {
      // Пропускаем middleware-слои (без HTTP-методов).
      if (!layer.methods || layer.methods.length === 0) continue;
      // В @koa/router layer.path уже содержит префикс роутера.
      routes.push(`${layer.methods.join(',').padEnd(6)} ${layer.path}`);
    }
  }
  return routes;
}

function apply(app) {
  for (const router of routers) {
    app.use(router.routes()).use(router.allowedMethods());
  }
}

module.exports = { apply, listRoutes, routers, Router };
