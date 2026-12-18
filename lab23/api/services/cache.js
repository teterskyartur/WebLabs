'use strict';

// Простой in-memory кэш с TTL.

class MemoryCache {
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value) {
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    return value;
  }

  del(key) {
    this.store.delete(key);
  }

  // Инвалидация по префиксу ключа (например, все ключи "students").
  invalidate(prefix = '') {
    for (const key of this.store.keys()) {
      if (!prefix || key.startsWith(prefix)) this.store.delete(key);
    }
  }

  clear() {
    this.store.clear();
  }

  get size() {
    return this.store.size;
  }
}

module.exports = MemoryCache;
