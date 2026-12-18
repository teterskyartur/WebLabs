'use strict';

// Маршруты REST API.

const Router = require('@koa/router');
const controller = require('../controllers/studentController');

const router = new Router({ prefix: '/api' });

router.get('/health', controller.health);
router.get('/metrics', controller.getMetrics);

// Специфичные маршруты регистрируются до параметрического /students/:id.
router.get('/students/stats', controller.getStats);
router.get('/students/search', controller.searchStudents);
router.post('/students/batch', controller.batchCreateStudents);

router.get('/students', controller.listStudents);
router.post('/students', controller.createStudent);
router.get('/students/:id', controller.getStudent);
router.put('/students/:id', controller.updateStudent);
router.delete('/students/:id', controller.deleteStudent);

module.exports = router;
