// Лабораторная работа №22 — Задание 5 (Экспертный уровень)
// REST API на Koa.js + MySQL: транзакции, кэширование, миграции, мониторинг.
// Запуск: node lab22/api/server.js
'use strict';

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const config = require('./config');
const { createPool, POOL_LIMIT } = require('./config/db');
const dbMiddleware = require('./middleware/db');
const errorHandler = require('./middleware/errorHandler');
const requestLogger = require('./middleware/logger');
const routes = require('./routes');
const { runMigrations } = require('./migrate');

const app = new Koa();
const pool = createPool();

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

function describeConnectionError(err) {
  const code = errorCode(err);
  if (code === 'ECONNREFUSED') return `Сервер MySQL недоступен (${config.DB.host}:${config.DB.port}).`;
  if (code === 'ETIMEDOUT') return `Таймаут подключения к MySQL (${config.DB.host}:${config.DB.port}).`;
  if (code === 'ER_ACCESS_DENIED_ERROR') return `Доступ запрещён для пользователя '${config.DB.user}'.`;
  return err.message || code || 'Неизвестная ошибка подключения';
}

// Логирование глобальных ошибок пула
pool.on('error', (err) => {
  console.error(`[POOL ERROR] ${err.code || err.message}`);
});

app.use(errorHandler); // централизованная обработка ошибок (самый внешний)
app.use(requestLogger); // логирование запросов
app.use(dbMiddleware(pool)); // внедрение пула в ctx.db
app.use(bodyParser({ jsonLimit: config.BODY_LIMIT })); // ограничение размера тела
app.use(routes.routes()).use(routes.allowedMethods());

// Корневой маршрут с информацией о работе
app.use((ctx) => {
  if (ctx.path === '/') {
    ctx.body = {
      lab: 'Лабораторная работа №22',
      student: config.FIO,
      group: config.GROUP,
      variant: config.VARIANT,
      endpoints: [
        'GET /api/students',
        'GET /api/students/:id',
        'POST /api/students',
        'PUT /api/students/:id',
        'DELETE /api/students/:id',
        'GET /api/students/stats',
        'POST /api/students/batch',
        'GET /api/groups',
        'POST /api/groups',
        'GET /api/groups/:id/students',
        'GET /api/cache/stats',
        'GET /api/metrics',
      ],
    };
  }
});

// Наполнение БД демо-данными (только если таблица пуста)
const FIRST_NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Сергей', 'Ольга', 'Дмитрий', 'Татьяна'];
const LAST_NAMES = ['Иванов', 'Петров', 'Сидоров', 'Кузнецов', 'Смирнов', 'Волков', 'Морозов', 'Новиков', 'Фёдоров', 'Егоров'];
const SEED_GROUPS = [config.GROUP, '479', '480'];

async function seedIfEmpty() {
  const [rows] = await pool.query('SELECT COUNT(*) AS cnt FROM students');
  if (rows[0].cnt > 0) return;
  const values = [];
  for (let i = 0; i < 100; i += 1) {
    const name = `${LAST_NAMES[i % LAST_NAMES.length]} ${FIRST_NAMES[i % FIRST_NAMES.length]}`;
    const group = SEED_GROUPS[i % SEED_GROUPS.length];
    const course = (i % 4) + 1;
    const grade = (2.5 + (i % 26) / 10).toFixed(2);
    values.push([name, group, course, grade]);
  }
  await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [values]);
  console.log('[INFO] Добавлены демо-данные: 100 студентов');
}

(async () => {
  console.log(`[INFO] Пул MySQL создан (лимит: ${POOL_LIMIT})`);

  // Проверка подключения — понятное сообщение при недоступности БД
  try {
    const conn = await pool.getConnection();
    conn.release();
  } catch (err) {
    console.error(`[ERROR] Не удалось подключиться к MySQL: ${describeConnectionError(err)}`);
    console.error('        Проверьте параметры в lab22/.env и доступность сервера MySQL.');
    process.exit(1);
  }

  try {
    const applied = await runMigrations({ silent: true });
    console.log(`[INFO] Миграции применены: ${applied}`);
  } catch (err) {
    console.error(`[ERROR] Миграции не применены: ${err.message}`);
  }

  try {
    await seedIfEmpty();
  } catch (err) {
    console.error(`[ERROR] Наполнение демо-данными: ${err.message}`);
  }

  app.listen(config.PORT, () => {
    console.log(`[INFO] Koa-сервер запущен на порту ${config.PORT}`);
    console.log(`[INFO] Группа: ${config.GROUP}`);
    console.log(`[INFO] Студент: ${config.FIO}, вариант ${config.VARIANT}`);
  });
})();

// Корректное завершение: закрываем пул перед выходом
process.on('SIGINT', async () => {
  console.log('\n[INFO] Завершение работы сервера...');
  await pool.end().catch(() => {});
  process.exit(0);
});
