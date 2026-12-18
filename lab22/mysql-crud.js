// Лабораторная работа №22 — Задание 2 (Средний уровень)
// Создание таблицы students и выполнение CRUD-операций через пул соединений.
// Запуск: node lab22/mysql-crud.js
'use strict';

const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || 'student',
  database: process.env.DB_NAME || 'bbmo_01_23',
};

const POOL_LIMIT = 10;

// Таблица students: движок InnoDB, кодировка utf8mb4
const CREATE_TABLE_SQL = `CREATE TABLE students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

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
  if (code === 'ECONNREFUSED') {
    return `Сервер MySQL недоступен (${DB_CONFIG.host}:${DB_CONFIG.port}).`;
  }
  if (code === 'ETIMEDOUT') {
    return `Таймаут подключения к MySQL (${DB_CONFIG.host}:${DB_CONFIG.port}).`;
  }
  if (code === 'ER_ACCESS_DENIED_ERROR') {
    return `Доступ запрещён для пользователя '${DB_CONFIG.user}'.`;
  }
  return err.message || code || 'Неизвестная ошибка подключения';
}

(async () => {
  console.log(`Студент: ${FIO} | Группа: ${GROUP} | Вариант: ${VARIANT}\n`);

  const pool = mysql.createPool({
    ...DB_CONFIG,
    waitForConnections: true,
    connectionLimit: POOL_LIMIT,
    queueLimit: 0,
  });

  try {
    try {
      const conn = await pool.getConnection();
      conn.release();
    } catch (err) {
      console.error(`✖ Не удалось подключиться к MySQL: ${describeError(err)}`);
      process.exitCode = 1;
      return;
    }

    // === Создание таблицы ===
    console.log('=== Создание таблицы ===');
    await pool.query('DROP TABLE IF EXISTS students');
    await pool.query(CREATE_TABLE_SQL);
    console.log('✔ Таблица students создана\n');

    // === INSERT (Create) ===
    console.log('=== INSERT ===');
    const [one] = await pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      ['Иван', GROUP, 1, 4.5]
    );
    console.log(`✔ Вставлен студент: id=${one.insertId}, affectedRows=${one.affectedRows}`);

    const many = [
      ['Мария', GROUP, 1, 3.8],
      ['Петр', GROUP, 2, 4.2],
      ['Анна', '479', 2, 4.7],
    ];
    const [bulk] = await pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES ?',
      [many]
    );
    console.log(`✔ Вставлено ${bulk.affectedRows} студента: affectedRows=${bulk.affectedRows}\n`);

    // === SELECT (Read) ===
    console.log('=== SELECT ===');
    const [all] = await pool.query('SELECT id, name, group_name, grade FROM students ORDER BY id');
    console.log('Все студенты:');
    for (const s of all) {
      console.log(`  id=${s.id}, name=${s.name}, group=${s.group_name}, grade=${s.grade}`);
    }
    console.log('');

    // Фильтр по группе + сортировка по оценке
    const [byGroup] = await pool.query(
      'SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
      [GROUP]
    );
    console.log(`Студенты группы ${GROUP} (сортировка по grade):`);
    for (const s of byGroup) {
      console.log(`  id=${s.id}, name=${s.name}, grade=${s.grade}`);
    }
    console.log('');

    // Пагинация LIMIT / OFFSET
    const [page] = await pool.query(
      'SELECT id, name FROM students ORDER BY id LIMIT ? OFFSET ?',
      [2, 1]
    );
    console.log('Пагинация (LIMIT 2 OFFSET 1):');
    for (const s of page) {
      console.log(`  id=${s.id}, name=${s.name}`);
    }
    console.log('');

    // === UPDATE ===
    console.log('=== UPDATE ===');
    const [u1] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [5.0, 1]);
    console.log(`✔ Обновлён студент id=1: affectedRows=${u1.affectedRows}, changedRows=${u1.changedRows}`);

    // Повторное обновление тем же значением → changedRows=0
    const [u2] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [5.0, 1]);
    console.log(`✔ Повторное обновление: affectedRows=${u2.affectedRows}, changedRows=${u2.changedRows}\n`);

    // === DELETE ===
    console.log('=== DELETE ===');
    const [d1] = await pool.query('DELETE FROM students WHERE id = ?', [1]);
    console.log(`✔ Удалён студент id=1: affectedRows=${d1.affectedRows}`);

    const [d2] = await pool.query('DELETE FROM students WHERE group_name = ?', ['479']);
    console.log(`✔ Удалены студенты группы 479: affectedRows=${d2.affectedRows}\n`);

    // === Параметризованные запросы и защита от SQL-инъекции ===
    console.log('=== Защита от SQL-инъекции ===');
    const evil = "'; DROP TABLE students; --";
    console.log(`Попытка инъекции: "${evil}"`);

    // Безопасный вариант: значение передаётся как параметр (плейсхолдер ?)
    const [safe] = await pool.query('SELECT COUNT(*) AS cnt FROM students WHERE name = ?', [evil]);
    console.log(`✔ Параметризованный запрос безопасен (найдено записей: ${safe[0].cnt})`);

    // Как выглядел бы опасный вариант с конкатенацией строк
    const unsafeSql = `SELECT COUNT(*) FROM students WHERE name = '${evil}'`;
    console.log('✖ Конкатенация привела бы к выполнению запроса:');
    console.log(`   ${unsafeSql}`);

    const [exists] = await pool.query("SHOW TABLES LIKE 'students'");
    if (exists.length) {
      console.log('✔ Таблица students по-прежнему существует — инъекция не сработала');
    }
  } catch (err) {
    console.error(`✖ Ошибка выполнения: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
