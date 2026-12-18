'use strict';

// Конфигурация приложения (Задание 5).

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';

module.exports = {
  FIO,
  GROUP,
  VARIANT,
  DB_NAME,
  MONGO_URI: process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}`,
  PORT: Number(process.env.PORT) || 3000,
  WS_PORT: Number(process.env.WS_PORT) || 3001,
  CACHE_TTL_MS: 60 * 1000,
  COLLECTION: 'students',
  GROUPS: ['478', '479', '480'],
};
