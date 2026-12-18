// Лабораторная работа №22 — Задание 5
// Конфигурация приложения и подключения к MySQL.
'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

module.exports = {
  FIO,
  GROUP,
  VARIANT,
  PORT: Number(process.env.PORT) || 3000,
  BODY_LIMIT: '1mb', // ограничение размера тела запроса
  CACHE_TTL_MS: 60 * 1000, // TTL кэша: 60 секунд
  DB: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD || 'student',
    database: process.env.DB_NAME || 'bbmo_01_23',
  },
};
