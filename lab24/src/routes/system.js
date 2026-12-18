'use strict';

// Системные маршруты: health, ready, metrics.

const Router = require('@koa/router');
const controller = require('../controllers/systemController');

const router = new Router();

router.get('/health', controller.health);
router.get('/ready', controller.ready);
router.get('/metrics', controller.getMetrics);

module.exports = router;
