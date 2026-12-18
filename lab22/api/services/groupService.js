// Бизнес-логика работы с группами.
'use strict';

const Student = require('../models/student');

function validationError(message) {
  const err = new Error(message);
  err.code = 'VALIDATION_ERROR';
  err.status = 400;
  return err;
}

async function list(db) {
  const [rows] = await db.query('SELECT id, name, created_at FROM `groups` ORDER BY name');
  return rows;
}

async function create(db, data) {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name) throw validationError('Поле name обязательно');
  const [result] = await db.query('INSERT INTO `groups` (name) VALUES (?)', [name]);
  const [rows] = await db.query('SELECT id, name, created_at FROM `groups` WHERE id = ?', [result.insertId]);
  return rows[0];
}

// Студенты группы: сначала находим группу по id, затем её студентов
async function studentsOfGroup(db, id) {
  const [groups] = await db.query('SELECT id, name FROM `groups` WHERE id = ?', [id]);
  if (!groups.length) return null;
  const group = groups[0];
  const [students] = await db.query(
    'SELECT * FROM students WHERE group_name = ? ORDER BY name',
    [group.name]
  );
  return { group, students: students.map(Student.toResponse) };
}

module.exports = { list, create, studentsOfGroup };
