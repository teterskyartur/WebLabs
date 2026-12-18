// Маршруты кэша.
'use strict';

const Router = require('@koa/router');
const ctrl = require('../controllers/cacheController');

const router = new Router();

router.get('/cache/stats', ctrl.stats);

module.exports = router;
