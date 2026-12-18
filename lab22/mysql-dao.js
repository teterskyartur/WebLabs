// Лабораторная работа №22 — Задание 4 (Сложный уровень)
// Слой доступа к данным (DAO) для таблицы students: валидация, пагинация, поиск, статистика.
// Запуск: node lab22/mysql-dao.js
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

// Формат group_name: 3 цифры (например 478) или ББМО-XX-XX
const GROUP_PATTERN = /^(\d{3}|ББМО-\d{2}-\d{2})$/i;

const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

// Ошибка валидации входных данных
class ValidationError extends Error {
  constructor(errors) {
    super(Array.isArray(errors) ? errors.join('; ') : String(errors));
    this.name = 'ValidationError';
    this.errors = Array.isArray(errors) ? errors : [String(errors)];
  }
}

// === Класс StudentDAO ===
// Инкапсулирует все SQL-запросы, использует пул, не раскрывает SQL наружу.
// Все методы асинхронные (Promise).
class StudentDAO {
  constructor(pool) {
    this.pool = pool;
  }

  // Валидация данных студента
  validate(data, { partial = false } = {}) {
    const errors = [];
    const value = {};
    const has = (k) => data[k] !== undefined && data[k] !== null;

    if (!partial || has('name')) {
      const name = typeof data.name === 'string' ? data.name.trim() : '';
      if (name.length < 2) errors.push('name слишком короткое (мин. 2 символа)');
      else if (name.length > 100) errors.push('name слишком длинное (макс. 100 символов)');
      else value.name = name;
    }

    if (!partial || has('group_name')) {
      const g = typeof data.group_name === 'string' ? data.group_name.trim() : '';
      if (!GROUP_PATTERN.test(g)) {
        errors.push(`group_name не соответствует формату (ожидается ${GROUP} или ББМО-XX-XX)`);
      } else {
        value.group_name = g;
      }
    }

    if (!partial || has('course')) {
      const c = Number(data.course);
      if (!Number.isInteger(c) || c < 1 || c > 4) errors.push('course должен быть целым числом от 1 до 4');
      else value.course = c;
    }

    if (has('grade')) {
      const grade = Number(data.grade);
      if (Number.isNaN(grade) || grade < 0 || grade > 5) errors.push('grade должен быть числом от 0 до 5 или NULL');
      else value.grade = grade;
    } else if (!partial) {
      value.grade = null; // grade может быть NULL
    }

    return { value, errors };
  }

  // create(data) — создание студента с валидацией
  async create(data) {
    const { value, errors } = this.validate(data);
    if (errors.length) throw new ValidationError(errors);
    const [result] = await this.pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [value.name, value.group_name, value.course, value.grade]
    );
    return this.findById(result.insertId);
  }

  // findById(id) — получение по ID
  async findById(id) {
    const [rows] = await this.pool.query('SELECT * FROM students WHERE id = ?', [id]);
    return rows[0] || null;
  }

  // Построение условий WHERE из фильтров
  buildFilters(options = {}) {
    const clauses = [];
    const params = [];
    if (options.group_name) {
      clauses.push('group_name = ?');
      params.push(options.group_name);
    }
    if (options.course !== undefined && options.course !== null) {
      clauses.push('course = ?');
      params.push(options.course);
    }
    if (options.grade_min !== undefined && options.grade_min !== null && options.grade_min !== '') {
      clauses.push('grade >= ?');
      params.push(options.grade_min);
    }
    if (options.grade_max !== undefined && options.grade_max !== null && options.grade_max !== '') {
      clauses.push('grade <= ?');
      params.push(options.grade_max);
    }
    return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
  }

  // Построение ORDER BY (только из белого списка столбцов)
  buildSort(sort) {
    const allowed = { id: 'id', name: 'name', grade: 'grade', course: 'course', created_at: 'created_at' };
    let column = 'id';
    let direction = 'ASC';
    if (sort) {
      const desc = String(sort).startsWith('-');
      const key = desc ? String(sort).slice(1) : String(sort);
      if (allowed[key]) {
        column = allowed[key];
        direction = desc ? 'DESC' : 'ASC';
      }
    }
    return { column, direction };
  }

  // findAll(options) — список с пагинацией, сортировкой, фильтрами
  async findAll(options = {}) {
    const { where, params } = this.buildFilters(options);
    const { column, direction } = this.buildSort(options.sort);
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 10;
    const offset = Number.isInteger(options.offset) && options.offset >= 0 ? options.offset : 0;

    const [countRows] = await this.pool.query(`SELECT COUNT(*) AS total FROM students ${where}`, params);
    const total = countRows[0].total;

    const [rows] = await this.pool.query(
      `SELECT * FROM students ${where} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return {
      items: rows,
      total,
      limit,
      offset,
      page: Math.floor(offset / limit) + 1,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  // update(id, data) — обновление
  async update(id, data) {
    const existing = await this.findById(id);
    if (!existing) return null;
    const { value, errors } = this.validate(data, { partial: true });
    if (errors.length) throw new ValidationError(errors);
    const fields = Object.keys(value);
    if (!fields.length) return existing;

    const setSql = fields.map((f) => `${f} = ?`).join(', ');
    const params = fields.map((f) => value[f]);
    await this.pool.query(`UPDATE students SET ${setSql} WHERE id = ?`, [...params, id]);
    return this.findById(id);
  }

  // delete(id) — удаление
  async delete(id) {
    const [result] = await this.pool.query('DELETE FROM students WHERE id = ?', [id]);
    return result.affectedRows;
  }

  // search(query) — поиск по имени
  async search(query) {
    const [rows] = await this.pool.query(
      'SELECT * FROM students WHERE name LIKE ? ORDER BY name',
      [`%${query}%`]
    );
    return rows;
  }

  // getStats() — статистика
  async getStats() {
    const [totals] = await this.pool.query(
      'SELECT COUNT(*) AS total, AVG(grade) AS avgGrade, MIN(grade) AS minGrade, MAX(grade) AS maxGrade FROM students'
    );
    const [byGroup] = await this.pool.query(
      'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
    );
    const [byCourse] = await this.pool.query(
      'SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course'
    );
    const t = totals[0];
    return {
      total: t.total,
      average: t.avgGrade,
      min: t.minGrade,
      max: t.maxGrade,
      byGroup,
      byCourse,
    };
  }
}

const FIRST_NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Сергей', 'Ольга', 'Дмитрий', 'Татьяна'];
const LAST_NAMES = ['Иванов', 'Петров', 'Сидоров', 'Кузнецов', 'Смирнов', 'Волков', 'Морозов', 'Новиков', 'Фёдоров', 'Егоров'];
const SEED_GROUPS = [GROUP, '479', '480'];
const SEED_TOTAL = 100;

async function seedIfEmpty(pool) {
  const [rows] = await pool.query('SELECT COUNT(*) AS cnt FROM students');
  if (rows[0].cnt > 0) return;
  const values = [];
  for (let i = 0; i < SEED_TOTAL; i += 1) {
    const name = `${LAST_NAMES[i % LAST_NAMES.length]} ${FIRST_NAMES[i % FIRST_NAMES.length]}`;
    const group = SEED_GROUPS[i % SEED_GROUPS.length];
    const course = (i % 4) + 1;
    const grade = (2.5 + (i % 26) / 10).toFixed(2);
    values.push([name, group, course, grade]);
  }
  await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [values]);
  console.log(`Добавлены демо-данные: ${SEED_TOTAL} студентов\n`);
}

function line(student) {
  return `  id=${student.id}, name=${student.name}, group=${student.group_name}, grade=${student.grade}`;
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

    await pool.query(CREATE_TABLE_SQL);
    await pool.query('DELETE FROM students');
    await seedIfEmpty(pool);

    const dao = new StudentDAO(pool);

    console.log(`=== StudentDAO (группа ${GROUP}) ===`);
    console.log('\n--- Создание с валидацией ---');
    const created = await dao.create({ name: 'Иван', group_name: GROUP, course: 2, grade: 4.5 });
    console.log(`✔ Создан: id=${created.id}, name=${created.name}`);

    for (const bad of [
      { name: 'И', group_name: GROUP, course: 2, grade: 4.5 },
      { name: 'Тест', group_name: 'НЕВЕРНО', course: 2, grade: 4.5 },
    ]) {
      try {
        await dao.create(bad);
      } catch (err) {
        console.log(`✖ Ошибка: ${err.message}`);
      }
    }

    console.log('\n--- Пагинация ---');
    const page = await dao.findAll({ limit: 5, offset: 0 });
    console.log('findAll({ limit: 5, offset: 0 }):');
    console.log(`  Всего: ${page.total}, Страница: ${page.page}/${page.pages}`);
    for (const s of page.items.slice(0, 3)) {
      console.log(line(s));
    }
    console.log('  ...');

    console.log('\n--- Фильтры ---');
    const f1 = await dao.findAll({ group_name: GROUP, course: 2 });
    console.log(`findAll({ group_name: '${GROUP}', course: 2 }):`);
    console.log(`  Найдено: ${f1.total} студентов\n`);

    const f2 = await dao.findAll({ grade_min: 4.0, grade_max: 5.0 });
    console.log("findAll({ grade_min: 4.0, grade_max: 5.0 }):");
    console.log(`  Найдено: ${f2.total} студента\n`);

    console.log('--- Поиск ---');
    const found = await dao.search('Иван');
    console.log("search('Иван'):");
    console.log(`  Найдено: ${found.length} студента`);
    for (const s of found.slice(0, 5)) {
      console.log(`  id=${s.id}, name=${s.name}`);
    }
    if (found.length > 5) console.log('  ...');

    console.log('\n--- Статистика ---');
    const stats = await dao.getStats();
    console.log(`Всего студентов:       ${stats.total}`);
    console.log(`Средний балл:          ${stats.average !== null ? Number(stats.average).toFixed(2) : '—'}`);
    console.log(`Минимальная оценка:    ${stats.min !== null ? Number(stats.min).toFixed(2) : '—'}`);
    console.log(`Максимальная оценка:   ${stats.max !== null ? Number(stats.max).toFixed(2) : '—'}`);
    console.log('\nПо группам:');
    for (const row of stats.byGroup) {
      console.log(`  ${row.group_name}: ${row.count}`);
    }
    console.log('\nПо курсам:');
    for (const row of stats.byCourse) {
      console.log(`  ${row.course} курс: ${row.count}`);
    }
  } catch (err) {
    console.error(`✖ Ошибка выполнения: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();

module.exports = { StudentDAO, ValidationError, GROUP_PATTERN };
