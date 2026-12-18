// Контроллер метрик БД.
'use strict';

const metrics = require('../services/metricsService');
const cache = require('../services/cacheService');

// GET /api/metrics
exports.get = async (ctx) => {
  const { hitRate } = cache.snapshot();
  ctx.body = metrics.snapshot(hitRate);
};
