// Применение и откат миграций БД.
// Применение:  node lab22/api/migrate.js
// Откат:       node lab22/api/migrate.js --rollback
'use strict';

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const config = require('./config');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const DOWN_MARKER = '-- DOWN';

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

function describeError(err) {
  const code = errorCode(err);
  if (code === 'ECONNREFUSED') return `Сервер MySQL недоступен (${config.DB.host}:${config.DB.port}).`;
  if (code === 'ETIMEDOUT') return `Таймаут подключения к MySQL (${config.DB.host}:${config.DB.port}).`;
  if (code === 'ER_ACCESS_DENIED_ERROR') return `Доступ запрещён для пользователя '${config.DB.user}'.`;
  return err.message || code || 'Неизвестная ошибка';
}

// Разбиваем файл миграции на части Up / Down по маркеру -- DOWN
function splitMigration(sql) {
  const idx = sql.indexOf(DOWN_MARKER);
  if (idx === -1) return { up: sql, down: '' };
  return { up: sql.slice(0, idx), down: sql.slice(idx + DOWN_MARKER.length) };
}

function listMigrationFiles() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

async function ensureMigrationsTable(conn) {
  await conn.query(`CREATE TABLE IF NOT EXISTS migrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

// Применение всех неприменённых миграций
async function runMigrations({ silent = false } = {}) {
  const conn = await mysql.createConnection({ ...config.DB, multipleStatements: true });
  try {
    await ensureMigrationsTable(conn);
    const [appliedRows] = await conn.query('SELECT name FROM migrations');
    const applied = new Set(appliedRows.map((r) => r.name));

    let count = 0;
    for (const file of listMigrationFiles()) {
      if (applied.has(file)) continue;
      const { up } = splitMigration(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
      await conn.query(up);
      await conn.query('INSERT INTO migrations (name) VALUES (?)', [file]);
      if (!silent) console.log(`[MIGRATE] Применена: ${file}`);
      count += 1;
    }
    return count;
  } finally {
    await conn.end();
  }
}

// Откат последней применённой миграции
async function rollbackLast({ silent = false } = {}) {
  const conn = await mysql.createConnection({ ...config.DB, multipleStatements: true });
  try {
    await ensureMigrationsTable(conn);
    const [rows] = await conn.query('SELECT name FROM migrations ORDER BY id DESC LIMIT 1');
    if (!rows.length) {
      if (!silent) console.log('[MIGRATE] Нет применённых миграций для отката');
      return 0;
    }
    const file = rows[0].name;
    const { down } = splitMigration(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    if (down.trim()) await conn.query(down);
    await conn.query('DELETE FROM migrations WHERE name = ?', [file]);
    if (!silent) console.log(`[MIGRATE] Откатана: ${file}`);
    return 1;
  } finally {
    await conn.end();
  }
}

// CLI-запуск
if (require.main === module) {
  const rollback = process.argv.includes('--rollback');
  (async () => {
    try {
      const changed = rollback ? await rollbackLast() : await runMigrations();
      console.log(`[MIGRATE] Готово. Изменений: ${changed}`);
    } catch (err) {
      console.error(`[MIGRATE] Ошибка: ${describeError(err)}`);
      process.exitCode = 1;
    }
  })();
}

module.exports = { runMigrations, rollbackLast, splitMigration, listMigrationFiles, ensureMigrationsTable, MIGRATIONS_DIR };
