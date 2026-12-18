'use strict';

// Маршруты пользователей (prefix: /api/users).

const Router = require('@koa/router');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const controller = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateBody, validateQuery, schemas } = require('../middleware/validationMiddleware');
const dbMiddleware = require('../middleware/dbMiddleware');

const router = new Router({ prefix: '/api/users' });

// Все маршруты пользователей требуют подключённой БД.
router.use(dbMiddleware);

// Специфичные маршруты регистрируются до параметрического /:id.
router.get('/stats', controller.getStats);
router.get('/search', validateQuery(schemas.searchQuery), controller.searchUsers);
router.get('/export', controller.exportUsers);

router.get('/', validateQuery(schemas.listQuery), controller.listUsers);
router.post('/', requireAuth, validateBody(schemas.createUser), controller.createUser);
router.post('/import', requireAuth, controller.importUsers);

// Загрузка аватара (multer). Опционально.
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({ storage: multer.diskStorage({ destination: uploadsDir }) });

function uploadSingle(field) {
  return async (ctx, next) => {
    try {
      await new Promise((resolve, reject) => {
        upload.single(field)(ctx.req, ctx.res, (err) => (err ? reject(err) : resolve()));
      });
    } catch (err) {
      ctx.status = 400;
      ctx.body = { error: 'Ошибка загрузки файла', status: 400, details: err.message };
      return;
    }
    await next();
  };
}

router.post('/:id/avatar', requireAuth, uploadSingle('avatar'), controller.uploadAvatar);

router.get('/:id', controller.getUser);
router.put('/:id', requireAuth, validateBody(schemas.updateUser), controller.updateUser);
router.delete('/:id', requireAuth, controller.deleteUser);

module.exports = router;
