'use strict';

// WebSocket-сервер для уведомлений клиентов об изменениях коллекции users.

const { WebSocketServer } = require('ws');
const config = require('../config');

let wss = null;

function start() {
  wss = new WebSocketServer({ port: config.WS_PORT });
  console.log(`[INFO] WebSocket-сервер на порту ${config.WS_PORT}`);

  wss.on('connection', (ws) => {
    console.log('[WS] Клиент подключён');
    ws.send(JSON.stringify({ type: 'welcome', message: 'Отслеживание изменений коллекции users', group: config.GROUP }));
    ws.on('close', () => console.log('[WS] Клиент отключён'));
  });

  return wss;
}

function broadcast(event) {
  if (!wss) return;
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

function stop() {
  if (wss) {
    wss.close();
    wss = null;
  }
}

module.exports = { start, broadcast, stop };
