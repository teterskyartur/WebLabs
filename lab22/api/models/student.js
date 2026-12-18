// Модель студента: валидация входных данных и преобразование строк БД.
'use strict';

const GROUP_PATTERN = /^(\d{3}|ББМО-\d{2}-\d{2})$/i;

// Ошибка валидации входных данных
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION_ERROR';
    this.status = 400;
  }
}

// Валидация данных студента. Возвращает { value, errors }.
function validate(data, { partial = false } = {}) {
  const errors = [];
  const value = {};
  const has = (k) => data[k] !== undefined && data[k] !== null && data[k] !== '';

  if (!partial || has('name')) {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (name.length < 2) errors.push('name слишком короткое (мин. 2 символа)');
    else if (name.length > 100) errors.push('name слишком длинное (макс. 100 символов)');
    else value.name = name;
  }

  if (!partial || has('group_name')) {
    const g = typeof data.group_name === 'string' ? data.group_name.trim() : '';
    if (!GROUP_PATTERN.test(g)) {
      errors.push('group_name не соответствует формату (ожидается 478 или ББМО-XX-XX)');
    } else {
      value.group_name = g;
    }
  }

  if (!partial || has('course')) {
    const course = Number(data.course);
    if (!Number.isInteger(course) || course < 1 || course > 4) {
      errors.push('course должен быть целым числом от 1 до 4');
    } else {
      value.course = course;
    }
  }

  if (has('grade')) {
    const grade = Number(data.grade);
    if (Number.isNaN(grade) || grade < 0 || grade > 5) {
      errors.push('grade должен быть числом от 0 до 5 или NULL');
    } else {
      value.grade = grade;
    }
  } else if (!partial) {
    value.grade = null;
  }

  return { value, errors };
}

// Приводим строку БД к виду для API-ответа
function toResponse(row) {
  return {
    id: row.id,
    name: row.name,
    group_name: row.group_name,
    course: row.course,
    grade: row.grade === null ? null : Number(row.grade),
    created_at: row.created_at,
  };
}

module.exports = { GROUP_PATTERN, validate, toResponse, ValidationError };
