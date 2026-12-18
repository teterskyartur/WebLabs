// Middleware внедрения пула MySQL в ctx.db.
'use strict';

const metrics = require('../services/metricsService');
const { logSql } = require('./logger');

// Все контроллеры используют ctx.db для параметризованных запросов.
function dbMiddleware(pool) {
  return async (ctx, next) => {
    ctx.db = {
      pool,
      // Параметризованный запрос + логирование + метрики
      async query(sql, params) {
        const start = Date.now();
        try {
          const [rows, fields] = await pool.query(sql, params);
          const ms = Date.now() - start;
          metrics.recordQuery(ms);
          logSql(sql, ms);
          return [rows, fields];
        } catch (err) {
          const ms = Date.now() - start;
          metrics.recordQuery(ms);
          metrics.recordError();
          logSql(sql, ms, err);
          throw err;
        }
      },
      // Соединение для транзакций (release — на стороне сервиса в finally)
      async getConnection() {
        return pool.getConnection();
      },
    };
    await next();
  };
}

module.exports = dbMiddleware;
