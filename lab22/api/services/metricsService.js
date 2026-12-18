// Сбор метрик по запросам к БД.
'use strict';

const state = {
  queries: 0,
  totalTime: 0, // суммарное время в мс
  errors: 0,
  startedAt: Date.now(),
};

function recordQuery(ms) {
  state.queries += 1;
  state.totalTime += ms;
}

function recordError() {
  state.errors += 1;
}

function snapshot(cacheHitRate = 0) {
  return {
    queries: state.queries,
    avgTime: state.queries > 0 ? Number((state.totalTime / state.queries).toFixed(2)) : 0,
    errors: state.errors,
    cacheHitRate,
  };
}

module.exports = { recordQuery, recordError, snapshot };
