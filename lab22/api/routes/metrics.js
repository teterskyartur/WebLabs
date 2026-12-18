// Маршруты метрик.
'use strict';

const Router = require('@koa/router');
const ctrl = require('../controllers/metricsController');

const router = new Router();

router.get('/metrics', ctrl.get);

module.exports = router;
