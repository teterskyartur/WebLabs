const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'lab16-secret-key';
const CACHE_TTL = 5 * 60 * 1000; 

const STUDENT = { name: 'Тетерский Артур Сергеевич', group: '478', variant: 19 };
const LOG_FILE = path.join(__dirname, 'operations.log');

function logToFile(line) {
  fs.appendFileSync(LOG_FILE, `${line}\n`);
}

app.use(cors());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const line = `[${ts}] ${req.method} ${req.path} ${res.statusCode} - ${Date.now() - start}ms`;
    console.log(line);
    logToFile(line);
  });
  next();
});

app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: true,
  message: { error: 'Слишком много запросов', status: 429 },
}));

const books = [];
const users = [];
let nextBookId = 1;

function random(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const GENRES = ['Роман', 'Фантастика', 'Детектив', 'Фэнтези', 'Наука', 'История'];
const AUTHORS = ['Толстой Л.Н.', 'Достоевский Ф.М.', 'Пушкин А.С.', 'Булгаков М.А.', 'Лукьяненко С.В.', 'Толкин Дж.Р.Р.'];
const WORDS = ['Тайна', 'Путь', 'Земля', 'Небо', 'Война', 'Мир', 'Тень', 'Свет', 'Сердце', 'Дорога'];

function makeBook(data = {}) {
  const id = nextBookId++;
  return {
    id,
    title: data.title || `${random(WORDS)} ${random(WORDS)}`,
    author: data.author || random(AUTHORS),
    year: data.year || 1900 + Math.floor(Math.random() * 120),
    genre: data.genre || random(GENRES),
    isbn: data.isbn || `978-${String(id).padStart(5, '0')}-${Math.floor(Math.random() * 90) + 10}-${Math.floor(Math.random() * 90) + 10}`,
    available: data.available !== undefined ? data.available : Math.random() > 0.3,
    reviews: [],
  };
}

[
  ['Война и мир', 'Толстой Л.Н.', 1869, 'Роман'],
  ['Преступление и наказание', 'Достоевский Ф.М.', 1866, 'Роман'],
  ['Евгений Онегин', 'Пушкин А.С.', 1833, 'Роман'],
  ['Мастер и Маргарита', 'Булгаков М.А.', 1967, 'Фэнтези'],
  ['Ночной дозор', 'Лукьяненко С.В.', 1998, 'Фантастика'],
].forEach(([title, author, year, genre]) => books.push(makeBook({ title, author, year, genre })));

while (books.length < 100) books.push(makeBook());

users.push({ id: 1, email: 'admin@example.com', name: 'Администратор', role: 'admin', password: bcrypt.hashSync('admin', 10) });
let nextUserId = 2;

const cache = new Map();
function clearCache() { cache.clear(); }

function cacheMiddleware(req, res, next) {
  if (req.method !== 'GET') return next();
  const key = req.originalUrl;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < CACHE_TTL) return res.json(hit.body);
  const json = res.json.bind(res);
  res.json = (data) => { cache.set(key, { time: Date.now(), body: data }); return json(data); };
  next();
}
app.use('/api/books', cacheMiddleware);

function checkValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Ошибка валидации', status: 400, details: errors.array() });
  }
  next();
}

const bookValidators = [
  body('title').trim().notEmpty().withMessage('Поле title обязательно'),
  body('author').trim().notEmpty().withMessage('Поле author обязательно'),
  body('year').isInt({ min: 0, max: 2100 }).withMessage('year должен быть числом 0-2100'),
];

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Требуется токен', status: 401 });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Недействительный токен', status: 401 });
  }
}

function authorize(role) {
  return (req, res, next) => {
    if (req.user && req.user.role === role) return next();
    res.status(403).json({ error: 'Доступ запрещён', status: 403 });
  };
}

function findBook(id) { return books.find((b) => b.id === Number(id)); }

app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>Лабораторная работа №16</title></head>
<body>
  <h1>Лабораторная работа №16</h1>
  <p>Студент: ${STUDENT.name}</p>
  <p>Группа: ${STUDENT.group}</p>
  <p>Вариант: ${STUDENT.variant}</p>
  <p>Дата и время: ${new Date().toLocaleString('ru-RU')}</p>
  <p>Привет! Это простое приложение на Express.js.</p>
  <h2>Маршруты</h2>
  <ul>
    <li>GET /</li>
    <li>GET /about</li>
    <li>GET /contacts</li>
    <li>GET /api/books</li>
    <li>GET /api/books/stats</li>
    <li>GET /api/books/search?author=</li>
    <li>POST /api/books (JWT)</li>
    <li>GET /api-docs</li>
  </ul>
</body>
</html>`);
});

app.get('/about', (req, res) => {
  res.json({ name: STUDENT.name, group: STUDENT.group, variant: STUDENT.variant });
});

app.get('/contacts', (req, res) => {
  res.json({ email: 'tetarskiy@example.com', phone: '+375 (29) 123-45-67', city: 'Минск' });
});

app.post('/auth/register', [
  body('email').isEmail().withMessage('Некорректный email'),
  body('password').isLength({ min: 3 }).withMessage('Пароль минимум 3 символа'),
  body('name').trim().notEmpty().withMessage('Поле name обязательно'),
], checkValidation, (req, res) => {
  const { email, password, name } = req.body;
  if (users.some((u) => u.email === email)) {
    return res.status(400).json({ error: 'Пользователь уже существует', status: 400 });
  }
  const user = { id: nextUserId++, email, name, role: 'user', password: bcrypt.hashSync(password, 10) };
  users.push(user);
  res.status(201).json({ message: 'Пользователь создан', id: user.id, email: user.email });
});

app.post('/auth/login', [
  body('email').isEmail().withMessage('Некорректный email'),
  body('password').notEmpty().withMessage('Пароль обязателен'),
], checkValidation, (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Неверный email или пароль', status: 401 });
  }
  const payload = { id: user.id, email: user.email, name: user.name, role: user.role };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token, user: payload });
});

app.get('/api/books/stats', (req, res) => {
  const byAuthor = {};
  const byGenre = {};
  books.forEach((b) => {
    byAuthor[b.author] = (byAuthor[b.author] || 0) + 1;
    byGenre[b.genre] = (byGenre[b.genre] || 0) + 1;
  });
  const years = books.map((b) => b.year);
  res.json({
    total: books.length,
    byAuthor,
    byGenre,
    oldestYear: Math.min(...years),
    newestYear: Math.max(...years),
  });
});

app.get('/api/books/search', (req, res) => {
  const author = (req.query.author || '').toLowerCase();
  res.json(books.filter((b) => b.author.toLowerCase().includes(author)));
});

app.get('/api/books/recommendations', (req, res) => {
  const genre = (req.query.genre || '').toLowerCase();
  res.json(books.filter((b) => b.available && (!genre || b.genre.toLowerCase() === genre)).slice(0, 10));
});

app.get('/api/books/available', (req, res) => {
  res.json(books.filter((b) => b.available));
});

app.get('/api/books/export', (req, res) => {
  if (req.query.format === 'json') return res.json(books);
  const header = 'id,title,author,year,genre,isbn,available';
  const rows = books.map((b) => [b.id, b.title, b.author, b.year, b.genre, b.isbn, b.available].join(','));
  res.type('text/csv').send([header, ...rows].join('\n'));
});

const upload = multer();
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const rows = lines.map((l) => l.split(','));
  if (rows[0] && rows[0][0].toLowerCase().includes('title')) rows.shift();
  return rows;
}

app.post('/api/books/import', upload.single('file'), (req, res) => {
  const csv = (req.file && req.file.buffer.toString('utf8')) || req.body.csv || '';
  if (!csv) return res.status(400).json({ error: 'Передайте CSV в файле или в поле csv', status: 400 });
  const rows = parseCsv(csv);
  const added = [];
  rows.forEach((r) => {
    if (!r[0]) return;
    added.push(makeBook({ title: r[0], author: r[1] || 'Неизвестен', year: Number(r[2]) || 2000, genre: r[3] || 'Прочее' }));
  });
  books.push(...added);
  clearCache();
  res.status(201).json({ message: 'Импортировано', count: added.length });
});

app.get('/api/books', (req, res) => {
  let list = books.slice();
  const { author, year, yearFrom, yearTo, search, sort, limit, page } = req.query;

  if (author) list = list.filter((b) => b.author.toLowerCase().includes(author.toLowerCase()));
  if (year) list = list.filter((b) => b.year === Number(year));
  if (yearFrom) list = list.filter((b) => b.year >= Number(yearFrom));
  if (yearTo) list = list.filter((b) => b.year <= Number(yearTo));
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
  }

  if (sort) {
    const desc = sort.startsWith('-');
    const field = desc ? sort.slice(1) : sort;
    list.sort((a, b) => (a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0) * (desc ? -1 : 1));
  }

  if (limit || page) {
    const lim = Number(limit) || 10;
    const pg = Number(page) || 1;
    const total = list.length;
    const data = list.slice((pg - 1) * lim, pg * lim);
    return res.json({ total, page: pg, limit: lim, data });
  }
  res.json(list);
});

app.post('/api/books', authenticate, bookValidators, checkValidation, (req, res) => {
  const { title, author, year, genre, isbn, available } = req.body;
  if (books.some((b) => b.title === title && b.author === author)) {
    return res.status(400).json({ error: 'Книга с таким названием и автором уже существует', status: 400 });
  }
  const book = makeBook({
    title, author, year: Number(year),
    genre: genre || 'Прочее',
    isbn: isbn || undefined,
    available: available !== undefined ? !!available : true,
  });
  books.push(book);
  clearCache();
  res.status(201).json(book);
});

app.get('/api/books/:id', (req, res) => {
  const book = findBook(req.params.id);
  if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
  res.json(book);
});

app.put('/api/books/:id', authenticate, bookValidators, checkValidation, (req, res) => {
  const book = findBook(req.params.id);
  if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
  const { title, author, year, genre, isbn, available } = req.body;
  if (title && author && books.some((b) => b.id !== book.id && b.title === title && b.author === author)) {
    return res.status(400).json({ error: 'Дубликат книги', status: 400 });
  }
  if (title !== undefined) book.title = title;
  if (author !== undefined) book.author = author;
  if (year !== undefined) book.year = Number(year);
  if (genre !== undefined) book.genre = genre;
  if (isbn !== undefined) book.isbn = isbn;
  if (available !== undefined) book.available = !!available;
  clearCache();
  res.json(book);
});

app.delete('/api/books/:id', authenticate, (req, res) => {
  const index = books.findIndex((b) => b.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
  const [removed] = books.splice(index, 1);
  clearCache();
  res.json({ message: 'Книга удалена', book: removed });
});

app.post('/api/books/:id/reviews', [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('rating от 1 до 5'),
  body('comment').trim().notEmpty().withMessage('comment обязателен'),
], checkValidation, (req, res) => {
  const book = findBook(req.params.id);
  if (!book) return res.status(404).json({ error: 'Книга не найдена', status: 404 });
  const review = { id: book.reviews.length + 1, rating: Number(req.body.rating), comment: req.body.comment };
  book.reviews.push(review);
  clearCache();
  res.status(201).json(review);
});

app.get('/api/admin/users', authenticate, authorize('admin'), (req, res) => {
  res.json(users.map(({ password, ...u }) => u));
});

app.get('/error', (req, res, next) => {
  const err = new Error('Тестовая синхронная ошибка');
  err.status = 500;
  next(err);
});

app.get('/async-error', async (req, res, next) => {
  try {
    throw new Error('Тестовая асинхронная ошибка');
  } catch (e) {
    next(e);
  }
});

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: { title: 'Лабораторная работа №16', version: '1.0.0' },
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  },
  apis: [__filename],
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @openapi
 * /api/books:
 *   get:
 *     summary: Список книг (фильтры, пагинация, сортировка)
 *     responses:
 *       200: { description: OK }
 *   post:
 *     summary: Добавить книгу
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201: { description: Создано }
 *       401: { description: Нет токена }
 * /api/books/stats:
 *   get:
 *     summary: Статистика по книгам
 *     responses:
 *       200: { description: OK }
 * /auth/login:
 *   post:
 *     summary: Вход, возвращает JWT
 *     responses:
 *       200: { description: OK }
 */

app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден', status: 404 });
});

app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ error: err.message || 'Внутренняя ошибка', status: err.status || 500 });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
  console.log(`Swagger: http://localhost:${PORT}/api-docs`);
  console.log(`Студент: ${STUDENT.name}, группа ${STUDENT.group}`);
});
