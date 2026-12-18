// Маршруты студентов.
'use strict';

const Router = require('@koa/router');
const ctrl = require('../controllers/studentController');

const router = new Router();

router.get('/students', ctrl.list);
router.get('/students/stats', ctrl.stats);
router.post('/students/batch', ctrl.createBatch);
router.get('/students/:id', ctrl.getById);
router.post('/students', ctrl.create);
router.put('/students/:id', ctrl.update);
router.delete('/students/:id', ctrl.remove);

module.exports = router;
