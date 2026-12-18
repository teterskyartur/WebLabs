'use strict';

// Маршруты аутентификации (prefix: /api/auth). Публичные.

const Router = require('@koa/router');
const controller = require('../controllers/authController');
const { validateBody, schemas } = require('../middleware/validationMiddleware');
const dbMiddleware = require('../middleware/dbMiddleware');

const router = new Router({ prefix: '/api/auth' });

router.use(dbMiddleware);

router.post('/register', validateBody(schemas.register), controller.register);
router.post('/login', validateBody(schemas.login), controller.login);
router.post('/refresh', validateBody(schemas.refresh), controller.refresh);
router.post('/logout', controller.logout);

module.exports = router;
