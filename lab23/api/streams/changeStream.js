'use strict';

// Change Streams: отслеживание изменений коллекции students.

const { EventEmitter } = require('events');
const db = require('../config/db');
const config = require('../config');

const bus = new EventEmitter();

function start() {
  const collection = db.getDb().collection(config.COLLECTION);
  const stream = collection.watch([], { fullDocument: 'updateLookup' });
  console.log('[INFO] Change Stream запущен');

  (async () => {
    try {
      for await (const change of stream) {
        const event = {
          operationType: change.operationType,
          documentKey: change.documentKey,
          fullDocument: change.fullDocument || null,
          at: new Date().toISOString(),
        };
        bus.emit('change', event);
      }
    } catch (err) {
      console.error(`[CHANGE] Ошибка Change Stream: ${err.message || err}`);
    }
  })();

  return stream;
}

module.exports = { start, bus };
