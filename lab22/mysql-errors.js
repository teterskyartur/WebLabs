// Лабораторная работа №22 — Задание 3 (Продвинутый уровень)
// Категории ошибок MySQL, обработка ошибок пула, потоковые запросы и транзакции.
// Запуск: node lab22/mysql-errors.js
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
const BIG_DATA_ROWS = 20000; // разумный объём для быстрой демонстрации потокового чтения

const CREATE_STUDENTS_SQL = `CREATE TABLE IF NOT EXISTS students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

let pool;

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

// === Демонстрация категорий ошибок ===
async function demoErrors(poolInstance) {
  console.log('=== Демонстрация ошибок ===');

  // Сетевые ошибки: ECONNREFUSED — подключение к несуществующему порту
  try {
    await mysql.createConnection({ ...DB_CONFIG, port: 9999 });
  } catch (err) {
    console.log(`[${errorCode(err)}] Сервер недоступен: ${DB_CONFIG.host}:9999`);
  }

  // Аутентификация: ER_ACCESS_DENIED_ERROR — неверный пароль
  try {
    await mysql.createConnection({ ...DB_CONFIG, password: 'wrong_password_123' });
  } catch (err) {
    console.log(`[${errorCode(err)}] Неверный пароль для пользователя ${DB_CONFIG.user}`);
  }

  // Синтаксис: ER_PARSE_ERROR — синтаксически неверный SQL
  try {
    await poolInstance.query('SELECT * FRM students');
  } catch (err) {
    console.log(`[${errorCode(err)}] Синтаксическая ошибка: SELECT * FRM students`);
  }

  // Готовим таблицу для следующих демонстраций
  await poolInstance.query(CREATE_STUDENTS_SQL);
  await poolInstance.query('DELETE FROM students WHERE id = ?', [1]);

  // Конфликты: ER_DUP_ENTRY — дублирование первичного ключа
  await poolInstance.query(
    'INSERT INTO students (id, name, group_name, course, grade) VALUES (?, ?, ?, ?, ?)',
    [1, 'Оригинал', GROUP, 1, 4.0]
  );
  try {
    await poolInstance.query(
      'INSERT INTO students (id, name, group_name, course, grade) VALUES (?, ?, ?, ?, ?)',
      [1, 'Дубль', GROUP, 1, 4.0]
    );
  } catch (err) {
    console.log(`[${err.code}] Дублирование ключа: id=1`);
  }

  // Ограничения: ER_BAD_NULL_ERROR — NULL в NOT NULL столбце
  try {
    await poolInstance.query(
      'INSERT INTO students (name, group_name, course) VALUES (?, ?, ?)',
      [null, GROUP, 1]
    );
  } catch (err) {
    console.log(`[${err.code}] NULL в NOT NULL столбце: name`);
  }
}

// === Обработка ошибок пула ===
function createAppPool() {
  const p = mysql.createPool({
    ...DB_CONFIG,
    waitForConnections: true,
    connectionLimit: POOL_LIMIT,
    queueLimit: 0,
  });
  // Слушатель error на самом пуле — логируем глобальные ошибки
  p.on('error', (err) => handlePoolError(err));
  return p;
}

function handlePoolError(err) {
  console.log(`[POOL ERROR] ${err.code || err.message}`);
  if (['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE'].includes(err.code)) {
    // Пересоздание пула при критических ошибках
    console.log('[POOL] Пересоздание пула...');
    const old = pool;
    pool = createAppPool();
    if (old) old.end().catch(() => {});
  }
}

function demoPoolErrors() {
  console.log('\n=== Обработка ошибок пула ===');
  // MySQL2 сам эмитит событие 'error' при обрыве соединения.
  // Здесь имитируем такой обрыв, чтобы показать работу слушателя.
  const fakeErr = Object.assign(new Error('connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
  pool.emit('error', fakeErr);
}

// === Потоковый запрос ===
async function demoStreaming(poolInstance) {
  console.log('\n=== Потоковый запрос ===');

  await poolInstance.query('DROP TABLE IF EXISTS big_data');
  await poolInstance.query(`CREATE TABLE big_data (
    id INT PRIMARY KEY AUTO_INCREMENT,
    value INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  console.log(`Генерация ${BIG_DATA_ROWS} записей в таблицу big_data...`);
  const batchSize = 1000;
  for (let start = 0; start < BIG_DATA_ROWS; start += batchSize) {
    const rows = [];
    for (let i = 0; i < batchSize && start + i < BIG_DATA_ROWS; i += 1) {
      rows.push([start + i + 1]);
    }
    await poolInstance.query('INSERT INTO big_data (value) VALUES ?', [rows]);
  }

  console.log(`Чтение ${BIG_DATA_ROWS} записей...`);
  const startTime = Date.now();
  const memBefore = process.memoryUsage().heapUsed;
  let peak = memBefore;
  let count = 0;
  const step = Math.max(1, Math.floor(BIG_DATA_ROWS / 10));

  const conn = await poolInstance.getConnection();
  try {
    await new Promise((resolve, reject) => {
      // .stream() читает данные по кускам через события data / end / error
      const stream = conn.connection.query('SELECT * FROM big_data ORDER BY id');
      stream.on('data', (row) => {
        count += 1;
        if (count % step === 0 || count === BIG_DATA_ROWS) {
          const pct = Math.round((count / BIG_DATA_ROWS) * 100);
          console.log(`[STREAM] Получено: ${count} (${pct}%)`);
        }
        const used = process.memoryUsage().heapUsed;
        if (used > peak) peak = used;
      });
      stream.on('end', resolve);
      stream.on('error', reject);
    });
  } finally {
    conn.release();
  }

  const seconds = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`✔ Обработано за ${seconds} сек`);
  console.log(`Пик памяти: ${Math.max(0, Math.round((peak - memBefore) / 1024 / 1024))} МБ`);

  // === Сравнение: SELECT целиком vs .stream() ===
  console.log('\nСравнение: SELECT целиком');
  const memBeforeAll = process.memoryUsage().heapUsed;
  const [allRows] = await poolInstance.query('SELECT * FROM big_data');
  const memAfterAll = process.memoryUsage().heapUsed;
  console.log(`✖ Загружено ${allRows.length} строк в память: +${Math.round((memAfterAll - memBeforeAll) / 1024 / 1024)} МБ`);
  console.log('  При большом объёме (100 000+) это приводит к "JavaScript heap out of memory"');
  console.log('  .stream() обрабатывает данные по кускам с постоянным потреблением памяти');
}

// === Транзакция ===
async function demoTransaction(poolInstance) {
  console.log('\n=== Транзакция ===');

  await poolInstance.query('DROP TABLE IF EXISTS txn_demo');
  await poolInstance.query(`CREATE TABLE txn_demo (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const conn = await poolInstance.getConnection();
  try {
    console.log('Начало транзакции');
    await conn.beginTransaction();

    const [i1] = await conn.query('INSERT INTO txn_demo (name) VALUES (?)', ['Запись 1']);
    console.log(`✔ INSERT 1 выполнен (id=${i1.insertId})`);

    const [i2] = await conn.query('INSERT INTO txn_demo (name) VALUES (?)', ['Запись 2']);
    console.log(`✔ INSERT 2 выполнен (id=${i2.insertId})`);

    try {
      // Дубликат первичного ключа → ошибка ER_DUP_ENTRY → откат всей транзакции
      await conn.query('INSERT INTO txn_demo (id, name) VALUES (?, ?)', [i1.insertId, 'Дубликат']);
      console.log('✔ INSERT 3 выполнен');
      await conn.commit();
      console.log('Commit выполнен');
    } catch (err) {
      console.log(`✖ INSERT 3 не выполнен (${err.code})`);
      await conn.rollback();
      console.log('Rollback выполнен');
    }
  } catch (err) {
    console.error(`✖ Ошибка транзакции: ${err.message}`);
    try {
      await conn.rollback();
    } catch (_) {
      /* игнорируем */
    }
  } finally {
    // Обязательный release() в finally
    conn.release();
    console.log('Соединение возвращено в пул');
  }
}

(async () => {
  console.log(`Студент: ${FIO} | Группа: ${GROUP} | Вариант: ${VARIANT}\n`);

  pool = createAppPool();

  try {
    const conn = await pool.getConnection();
    conn.release();
  } catch (err) {
    console.error(`✖ Не удалось подключиться к MySQL: ${describeError(err)}`);
    await pool.end().catch(() => {});
    process.exitCode = 1;
    return;
  }

  try {
    await demoErrors(pool);
    demoPoolErrors();
    await demoStreaming(pool);
    await demoTransaction(pool);
  } catch (err) {
    console.error(`✖ Ошибка выполнения: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
