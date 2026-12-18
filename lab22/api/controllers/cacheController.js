// Контроллер статистики кэша.
'use strict';

const cache = require('../services/cacheService');

// GET /api/cache/stats
exports.stats = async (ctx) => {
  const s = cache.snapshot();
  ctx.body = {
    size: s.size,
    hits: s.hits,
    misses: s.misses,
    hitRate: s.hitRate,
    ttl: Math.round(cache.TTL / 1000),
  };
};
