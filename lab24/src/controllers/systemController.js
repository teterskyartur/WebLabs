'use strict';

// Контроллеры системных эндпоинтов: health, ready, metrics.

const db = require('../db');
const config = require('../config');
const metrics = require('../services/metricsService');

/**
 * @openapi
 * /health:
 *   get:
 *     tags: [System]
 *     summary: Healthcheck
 *     responses:
 *       200: { description: status, uptime, db }
 * /ready:
 *   get:
 *     tags: [System]
 *     summary: Readiness probe
 *     responses:
 *       200: { description: Приложение готово }
 *       503: { description: БД недоступна }
 * /metrics:
 *   get:
 *     tags: [System]
 *     summary: Метрики Prometheus
 *     responses:
 *       200: { description: Текст в формате Prometheus }
 */
function health(ctx) {
  ctx.body = {
    status: db.isConnected() ? 'ok' : 'degraded',
    uptime: Math.round(process.uptime()),
    db: db.isConnected() ? 'connected' : 'disconnected',
    group: config.GROUP,
    variant: config.VARIANT,
  };
}

function ready(ctx) {
  if (db.isConnected()) {
    ctx.body = { status: 'ready', db: 'connected' };
  } else {
    ctx.status = 503;
    ctx.body = { status: 'not_ready', db: 'disconnected', error: 'База данных недоступна', status: 503 };
  }
}

function getMetrics(ctx) {
  ctx.type = 'text/plain; version=0.0.4; charset=utf-8';
  ctx.body = metrics.prometheus();
}

function metricsJson(ctx) {
  ctx.body = { data: metrics.snapshot() };
}

module.exports = { health, ready, getMetrics, metricsJson };
