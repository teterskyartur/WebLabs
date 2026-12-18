'use strict';

// Конфигурация приложения (ЛР24). Значения читаются из lab24/.env.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// --- Личные данные (вариант 19) ---
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';

// Формат группы: ББМО-XX-XX либо трёхзначный номер (478).
const GROUP_RE = /^(ББМО-\d{2}-\d{2}|\d{3})$/;

module.exports = {
  FIO,
  GROUP,
  VARIANT,

  DB_NAME,
  MONGO_URI: process.env.MONGO_URI || `mongodb://localhost:27017/${DB_NAME}`,

  PORT: Number(process.env.PORT) || 3000,
  WS_PORT: Number(process.env.WS_PORT) || 3001,

  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_change_me',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  ACCESS_TTL: '15m',
  REFRESH_TTL: '7d',
  ACCESS_TTL_SEC: 15 * 60,
  REFRESH_TTL_SEC: 7 * 24 * 60 * 60,

  COLLECTION_USERS: 'users',

  GROUP_RE,

  // Rate limiting: 100 запросов в минуту на IP.
  RATE_LIMIT_WINDOW_MS: 60 * 1000,
  RATE_LIMIT_MAX: 100,
};
