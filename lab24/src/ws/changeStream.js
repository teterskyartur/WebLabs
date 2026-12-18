'use strict';

// Change Stream коллекции users → рассылка событий подключённым WS-клиентам.

const { EventEmitter } = require('events');
const db = require('../db');
const config = require('../config');

const bus = new EventEmitter();

function start() {
  const collection = db.getDb().collection(config.COLLECTION_USERS);
  const stream = collection.watch([], { fullDocument: 'updateLookup' });
  console.log('[INFO] Change Stream коллекции users запущен');

  (async () => {
    try {
      for await (const change of stream) {
        const event = {
          type: 'user_change',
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
