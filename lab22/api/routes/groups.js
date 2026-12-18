// Маршруты групп.
'use strict';

const Router = require('@koa/router');
const ctrl = require('../controllers/groupController');

const router = new Router();

router.get('/groups', ctrl.list);
router.post('/groups', ctrl.create);
router.get('/groups/:id/students', ctrl.students);

module.exports = router;
