// Бизнес-логика работы со студентами. Все запросы — параметризованные.
'use strict';

const Student = require('../models/student');

function validationError(message) {
  const err = new Error(message);
  err.code = 'VALIDATION_ERROR';
  err.status = 400;
  return err;
}

function throwIf(errors, context) {
  if (errors.length) {
    const prefix = context ? `${context}: ` : '';
    throw validationError(prefix + errors.join('; '));
  }
}

// Построение WHERE и ORDER BY для списка
function buildQuery(options = {}) {
  const clauses = [];
  const params = [];
  if (options.group_name) {
    clauses.push('group_name = ?');
    params.push(options.group_name);
  }
  if (options.course) {
    clauses.push('course = ?');
    params.push(options.course);
  }
  if (options.grade_min !== undefined && options.grade_min !== null) {
    clauses.push('grade >= ?');
    params.push(options.grade_min);
  }
  if (options.grade_max !== undefined && options.grade_max !== null) {
    clauses.push('grade <= ?');
    params.push(options.grade_max);
  }

  const allowedSort = { id: 'id', name: 'name', grade: 'grade', course: 'course', created_at: 'created_at', group_name: 'group_name' };
  let column = 'id';
  let direction = 'ASC';
  if (options.sort) {
    const desc = String(options.sort).startsWith('-');
    const key = desc ? String(options.sort).slice(1) : String(options.sort);
    if (allowedSort[key]) {
      column = allowedSort[key];
      direction = desc ? 'DESC' : 'ASC';
    }
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
    column,
    direction,
  };
}

async function list(db, options = {}) {
  const { where, params, column, direction } = buildQuery(options);
  const limit = Math.max(1, Number(options.limit) || 10);
  const offset = Math.max(0, Number(options.offset) || 0);

  const [countRows] = await db.query(`SELECT COUNT(*) AS total FROM students ${where}`, params);
  const [rows] = await db.query(
    `SELECT * FROM students ${where} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const total = countRows[0].total;
  return {
    items: rows.map(Student.toResponse),
    total,
    limit,
    offset,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function getById(db, id) {
  const [rows] = await db.query('SELECT * FROM students WHERE id = ?', [id]);
  return rows.length ? Student.toResponse(rows[0]) : null;
}

async function create(db, data) {
  const { value, errors } = Student.validate(data);
  throwIf(errors);
  const [result] = await db.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    [value.name, value.group_name, value.course, value.grade]
  );
  return getById(db, result.insertId);
}

async function update(db, id, data) {
  const existing = await getById(db, id);
  if (!existing) return null;

  const { value, errors } = Student.validate(data, { partial: true });
  throwIf(errors);
  const fields = Object.keys(value);
  if (!fields.length) return existing;

  const setSql = fields.map((f) => `${f} = ?`).join(', ');
  await db.query(`UPDATE students SET ${setSql} WHERE id = ?`, [...fields.map((f) => value[f]), id]);
  return getById(db, id);
}

async function remove(db, id) {
  const [result] = await db.query('DELETE FROM students WHERE id = ?', [id]);
  return result.affectedRows;
}

async function stats(db) {
  const [totals] = await db.query('SELECT COUNT(*) AS total, AVG(grade) AS avgGrade FROM students');
  const [byGroupRows] = await db.query(
    'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
  );
  const byGroup = {};
  for (const row of byGroupRows) byGroup[row.group_name] = row.count;

  const t = totals[0];
  return {
    total: t.total,
    averageGrade: t.avgGrade === null ? null : Number(Number(t.avgGrade).toFixed(2)),
    byGroup,
  };
}

// Массовое создание в одной транзакции: при ошибке — полный откат
async function createBatch(db, list, logSql) {
  if (!Array.isArray(list) || list.length === 0) {
    throw validationError('Ожидается непустой массив студентов');
  }

  const values = [];
  for (const item of list) {
    const { value, errors } = Student.validate(item || {});
    throwIf(errors, `Студент "${item && item.name ? item.name : '?'}"`);
    values.push([value.name, value.group_name, value.course, value.grade]);
  }

  const connection = await db.getConnection();
  try {
    if (logSql) logSql('BEGIN TRANSACTION');
    await connection.beginTransaction();

    const [result] = await connection.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES ?',
      [values]
    );

    if (logSql) logSql(`INSERT INTO students ... (${result.affectedRows} строк)`);
    await connection.commit();
    if (logSql) logSql('COMMIT');

    return result.affectedRows;
  } catch (err) {
    await connection.rollback();
    if (logSql) logSql('ROLLBACK');
    throw err;
  } finally {
    // Обязательный release() в finally
    connection.release();
  }
}

module.exports = { list, getById, create, update, remove, stats, createBatch };
