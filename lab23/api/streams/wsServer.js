'use strict';

// WebSocket-сервер: рассылка событий Change Streams клиентам.

const { WebSocketServer } = require('ws');
const config = require('../config');

let wss = null;

function start() {
  wss = new WebSocketServer({ port: config.WS_PORT });
  console.log(`[INFO] WebSocket на порту ${config.WS_PORT}`);

  wss.on('connection', (ws) => {
    console.log('[WS] Подключен');
    ws.send(JSON.stringify({ type: 'welcome', message: 'Отслеживание изменений students' }));
    ws.on('close', () => console.log('[WS] Отключен'));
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
