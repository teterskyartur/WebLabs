'use strict';

// Сбор и хранение метрик запросов.

const metrics = {
  startedAt: new Date().toISOString(),
  requests: 0,
  errors: 0,
  totalTimeMs: 0,
  byRoute: {},
};

function record({ method, path, status, ms }) {
  metrics.requests++;
  metrics.totalTimeMs += ms;
  if (status >= 400) metrics.errors++;

  const key = `${method} ${path}`;
  const route = metrics.byRoute[key] || { count: 0, errors: 0, totalMs: 0 };
  route.count++;
  route.totalMs += ms;
  if (status >= 400) route.errors++;
  metrics.byRoute[key] = route;
}

function snapshot() {
  const byRoute = {};
  for (const [key, value] of Object.entries(metrics.byRoute)) {
    byRoute[key] = {
      count: value.count,
      errors: value.errors,
      avgMs: Math.round((value.totalMs / value.count) * 100) / 100,
    };
  }
  return {
    startedAt: metrics.startedAt,
    uptimeSec: Math.round((Date.now() - Date.parse(metrics.startedAt)) / 1000),
    requests: metrics.requests,
    errors: metrics.errors,
    avgTimeMs: metrics.requests ? Math.round((metrics.totalTimeMs / metrics.requests) * 100) / 100 : 0,
    byRoute,
  };
}

module.exports = { record, snapshot };
