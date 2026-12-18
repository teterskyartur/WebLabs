// Лабораторная работа №22 — Задание 1 (Базовый уровень)
// Установка соединения с MySQL: одиночное соединение и пул соединений.
// Запуск: node lab22/mysql-connect.js
'use strict';

const path = require('path');
const mysql = require('mysql2/promise');

// Загружаем переменные окружения из lab22/.env независимо от текущего каталога
require('dotenv').config({ path: path.join(__dirname, '.env') });

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const POOL_LIMIT = 10;

// Параметры подключения берутся из переменных окружения (.env)
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'student', // не root!
  password: process.env.DB_PASSWORD || 'student',
  database: process.env.DB_NAME || 'bbmo_01_23',
};

// Извлекаем код ошибки (на Windows драйвер может вернуть AggregateError с пустым message)
function errorCode(err) {
  const codes = [];
  if (err && err.code) codes.push(err.code);
  if (err && Array.isArray(err.errors)) {
    for (const e of err.errors) if (e && e.code) codes.push(e.code);
  }
  if (codes.includes('ECONNREFUSED')) return 'ECONNREFUSED';
  return codes[0] || null;
}

// Понятные русские сообщения для типовых ошибок подключения
function describeError(err, cfg = DB_CONFIG) {
  const code = errorCode(err);
  if (code === 'ECONNREFUSED') {
    return `Сервер MySQL недоступен (${cfg.host}:${cfg.port}). Проверьте, запущен ли сервер.`;
  }
  if (code === 'ETIMEDOUT') {
    return `Таймаут подключения к MySQL (${cfg.host}:${cfg.port}). Проверьте доступность сервера.`;
  }
  if (code === 'ENOTFOUND') {
    return `Хост '${cfg.host}' не найден. Проверьте параметр DB_HOST.`;
  }
  if (code === 'ER_ACCESS_DENIED_ERROR') {
    return `Доступ запрещён для пользователя '${cfg.user}' (неверный логин или пароль).`;
  }
  if (code === 'ER_BAD_DB_ERROR') {
    return `База данных '${cfg.database}' не найдена. Создайте её отдельно.`;
  }
  return err.message || code || 'Неизвестная ошибка подключения';
}

// 1. Одиночное соединение (createConnection) — одно TCP-соединение
async function singleConnection() {
  console.log('=== Одиночное соединение ===');
  let connection;
  try {
    connection = await mysql.createConnection(DB_CONFIG);
    console.log('✔ Подключение установлено');

    const [versionRows] = await connection.query('SELECT VERSION() AS version');
    const [dbRows] = await connection.query('SELECT DATABASE() AS db');
    const [userRows] = await connection.query('SELECT CURRENT_USER() AS user');

    console.log(`Версия MySQL: ${versionRows[0].version}`);
    console.log(`Текущая БД: ${dbRows[0].db}`);
    console.log(`Пользователь: ${userRows[0].user}`);
    return true;
  } catch (err) {
    console.error(`✖ Ошибка подключения: ${describeError(err)}`);
    process.exitCode = 1;
    return false;
  } finally {
    // Соединение закрывается после выполнения запроса
    if (connection) {
      await connection.end();
      console.log('✖ Соединение закрыто');
    }
  }
}

// 2. Пул соединений (createPool) — лимит 10
async function poolConnection() {
  console.log('\n=== Пул соединений ===');
  const pool = mysql.createPool({
    ...DB_CONFIG,
    waitForConnections: true,
    connectionLimit: POOL_LIMIT,
    queueLimit: 0,
  });
  try {
    const [versionRows] = await pool.query('SELECT VERSION() AS version');
    const [dbRows] = await pool.query('SELECT DATABASE() AS db');

    console.log(`✔ Пул создан (лимит: ${POOL_LIMIT})`);
    console.log(`Версия MySQL: ${versionRows[0].version}`);
    console.log(`Текущая БД: ${dbRows[0].db}`);
    console.log(`Соединений в пуле: ${POOL_LIMIT}`);
    console.log('✔ Пул готов к работе');
    return true;
  } catch (err) {
    console.error(`✖ Ошибка пула: ${describeError(err)}`);
    process.exitCode = 1;
    return false;
  } finally {
    // В приложении пул остаётся открытым; здесь закрываем его,
    // чтобы скрипт корректно завершился.
    await pool.end();
    console.log('Пул закрыт (завершение скрипта)');
  }
}

(async () => {
  console.log(`Студент: ${FIO}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`Вариант: ${VARIANT}\n`);

  await singleConnection();
  await poolConnection();

  console.log('\nПодсказка: при ошибке подключения проверьте параметры в lab22/.env и доступность сервера MySQL.');
})();
