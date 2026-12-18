'use strict';

// Административные маршруты (prefix: /api/admin). Только роль admin.

const Router = require('@koa/router');
const controller = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const dbMiddleware = require('../middleware/dbMiddleware');

const router = new Router({ prefix: '/api/admin' });

router.use(dbMiddleware);
router.use(requireAuth);
router.use(requireRole('admin'));

router.get('/users', controller.listAllUsers);

module.exports = router;
