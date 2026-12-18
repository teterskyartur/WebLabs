'use strict';

// Сервис метрик в формате Prometheus + JSON-снимок.

const counters = new Map(); // "method|path|status" -> count
let totalRequests = 0;
const startedAt = Date.now();

function record({ method, path, status }) {
  totalRequests++;
  const key = `${method}|${path}|${status}`;
  counters.set(key, (counters.get(key) || 0) + 1);
}

function snapshot() {
  const byRoute = {};
  for (const [key, count] of counters) {
    byRoute[key] = count;
  }
  return {
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    requests: totalRequests,
    byRoute,
  };
}

// Экспорт метрик в текстовом формате Prometheus.
function prometheus() {
  const lines = [];
  lines.push('# HELP http_requests_total Total number of HTTP requests');
  lines.push('# TYPE http_requests_total counter');
  for (const [key, count] of counters) {
    const [method, path, status] = key.split('|');
    lines.push(`http_requests_total{method="${method}",path="${path}",status="${status}"} ${count}`);
  }

  lines.push('# HELP process_uptime_seconds Process uptime in seconds');
  lines.push('# TYPE process_uptime_seconds gauge');
  lines.push(`process_uptime_seconds ${process.uptime()}`);

  return `${lines.join('\n')}\n`;
}

module.exports = { record, snapshot, prometheus };
