// Объединение маршрутов под префиксом /api.
'use strict';

const Router = require('@koa/router');

const students = require('./students');
const groups = require('./groups');
const cache = require('./cache');
const metrics = require('./metrics');

const router = new Router();

router.use('/api', students.routes(), students.allowedMethods());
router.use('/api', groups.routes(), groups.allowedMethods());
router.use('/api', cache.routes(), cache.allowedMethods());
router.use('/api', metrics.routes(), metrics.allowedMethods());

module.exports = router;
