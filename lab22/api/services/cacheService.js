// In-memory кэш с TTL (для GET-запросов).
'use strict';

const TTL = 60 * 1000; // 60 секунд

const store = new Map();
const stats = { hits: 0, misses: 0 };

function get(key) {
  const entry = store.get(key);
  if (!entry) {
    stats.misses += 1;
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    stats.misses += 1;
    return null;
  }
  stats.hits += 1;
  return entry.value;
}

function set(key, value, ttl = TTL) {
  store.set(key, { value, expiresAt: Date.now() + ttl });
}

function del(key) {
  store.delete(key);
}

// Инвалидация всех ключей с заданным префиксом
function invalidatePrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

function clear() {
  store.clear();
}

function snapshot() {
  const total = stats.hits + stats.misses;
  return {
    size: store.size,
    hits: stats.hits,
    misses: stats.misses,
    hitRate: total > 0 ? Number((stats.hits / total).toFixed(2)) : 0,
  };
}

module.exports = { get, set, del, invalidatePrefix, clear, snapshot, TTL };
