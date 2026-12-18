'use strict';

// Middleware: валидация входных данных через Joi.
// Экспортирует схемы и фабрики мидлваров для body и query.

const Joi = require('joi');
const config = require('../config');

const GROUP_PATTERN = Joi.string()
  .trim()
  .pattern(config.GROUP_RE)
  .messages({ 'string.pattern.base': 'формат ББМО-XX-XX' });

const baseUserFields = {
  name: Joi.string().trim().min(2).max(100).messages({
    'string.min': 'минимум 2 символа',
    'string.max': 'максимум 100 символов',
    'string.base': 'должно быть строкой',
    'string.empty': 'обязательное поле',
  }),
  email: Joi.string().trim().lowercase().email().messages({
    'string.email': 'неверный формат',
    'string.empty': 'обязательное поле',
  }),
  group_name: GROUP_PATTERN,
  age: Joi.number().integer().min(16).max(100).messages({
    'number.min': 'минимум 16',
    'number.max': 'максимум 100',
    'number.base': 'должно быть числом',
    'number.integer': 'должно быть целым числом',
  }),
  course: Joi.number().integer().min(1).max(4).messages({
    'number.min': 'минимум 1',
    'number.max': 'максимум 4',
    'number.base': 'должно быть числом',
  }),
  phone: Joi.string().trim().max(30).allow('', null),
  password: Joi.string().min(6).max(100).messages({
    'string.min': 'минимум 6 символов',
  }),
  role: Joi.string().valid('user', 'admin', 'moderator'),
};

const schemas = {
  // POST /api/users
  createUser: Joi.object({
    ...baseUserFields,
    name: baseUserFields.name.required().messages({
      'any.required': 'обязательное поле',
      'string.min': 'минимум 2 символа',
      'string.empty': 'обязательное поле',
    }),
    email: baseUserFields.email.required().messages({
      'any.required': 'обязательное поле',
      'string.email': 'неверный формат',
      'string.empty': 'обязательное поле',
    }),
    group_name: GROUP_PATTERN.required().messages({
      'any.required': 'обязательное поле',
      'string.pattern.base': 'формат ББМО-XX-XX',
    }),
  }),

  // PUT /api/users/:id — хотя бы одно поле
  updateUser: Joi.object(baseUserFields).min(1).messages({
    'object.min': 'нужно передать хотя бы одно поле',
  }),

  // GET /api/users — пагинация, фильтры, сортировка
  listQuery: Joi.object({
    page: Joi.number().integer().min(1).default(1).messages({
      'number.min': 'должно быть больше 0',
      'number.base': 'должно быть числом',
      'number.integer': 'должно быть целым числом',
    }),
    limit: Joi.number().integer().min(1).max(100).default(10).messages({
      'number.min': 'должно быть больше 0',
      'number.max': 'не более 100',
      'number.base': 'должно быть числом',
    }),
    sort: Joi.string().valid('name', '-name', 'age', '-age', 'email', '-email', 'created_at', '-created_at', 'course', '-course').messages({
      'any.only': 'недопустимое поле сортировки',
    }),
    group_name: GROUP_PATTERN,
    course: Joi.number().integer().min(1).max(4),
    age_min: Joi.number().integer().min(0).max(120),
    age_max: Joi.number().integer().min(0).max(120),
    search: Joi.string().trim().max(100).allow(''),
  }),

  // GET /api/users/search
  searchQuery: Joi.object({
    q: Joi.string().trim().min(1).max(100).required().messages({
      'any.required': 'обязательное поле',
      'string.empty': 'обязательное поле',
      'string.min': 'минимум 1 символ',
    }),
  }),

  // Аутентификация
  register: Joi.object({
    name: baseUserFields.name.required().messages({ 'any.required': 'обязательное поле', 'string.min': 'минимум 2 символа' }),
    email: baseUserFields.email.required().messages({ 'any.required': 'обязательное поле', 'string.email': 'неверный формат' }),
    password: Joi.string().min(6).max(100).required().messages({
      'any.required': 'обязательное поле',
      'string.min': 'минимум 6 символов',
    }),
    group_name: GROUP_PATTERN.optional(),
    role: Joi.string().valid('user', 'admin', 'moderator').default('user'),
  }),

  login: Joi.object({
    email: baseUserFields.email.required().messages({ 'any.required': 'обязательное поле', 'string.email': 'неверный формат' }),
    password: Joi.string().required().messages({ 'any.required': 'обязательное поле' }),
  }),

  refresh: Joi.object({
    refreshToken: Joi.string().required().messages({ 'any.required': 'обязательное поле' }),
  }),
};

function toDetails(error) {
  return error.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
}

// Фабрика мидлвара валидации. source: 'body' | 'query'.
function validate(source, schema) {
  return async (ctx, next) => {
    const input = source === 'query' ? ctx.query : (ctx.request.body || {});
    const { error, value } = schema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      const err = new Error('Validation failed');
      err.status = 400;
      err.details = toDetails(error);
      throw err;
    }

    if (source === 'query') ctx.validatedQuery = value;
    else ctx.request.body = value;

    await next();
  };
}

module.exports = {
  schemas,
  validate,
  validateBody: (schema) => validate('body', schema),
  validateQuery: (schema) => validate('query', schema),
  toDetails,
};
