const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const PORT = 3000;

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

app.use(async (ctx, next) => {
  const start = Date.now();
  await next();
  console.log(`[${now()}] ${ctx.method} ${ctx.path} - ${Date.now() - start}ms`);
});

app.use(async (ctx, next) => {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.body = { error: 'Не найдено', status: 404 };
    }
  } catch (err) {
    ctx.status = err.status || 500;
    ctx.body = { error: err.message || 'Внутренняя ошибка сервера', status: ctx.status };
  }
});

app.use(bodyParser());

async function authMiddleware(ctx, next) {
  if (!ctx.get('Authorization')) {
    ctx.status = 401;
    ctx.body = { error: 'Требуется заголовок Authorization', status: 401 };
    return;
  }
  await next();
}

const mainRouter = new Router();

mainRouter.get('/', (ctx) => {
  ctx.type = 'html';
  ctx.body = `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>Лабораторная работа №15</title></head>
<body>
  <h1>Лабораторная работа №15</h1>
  <p>Группа: ${GROUP}</p>
  <p>Вариант: ${VARIANT}</p>
  <p>Студент: ${FIO}</p>
  <p>Дата и время: ${now()}</p>
  <p>Привет! Это сервер на Koa.js.</p>
</body>
</html>`;
});

mainRouter.get('/protected', authMiddleware, (ctx) => {
  ctx.body = { message: 'Доступ разрешён', user: FIO };
});

mainRouter.get('/error', () => {
  throw new Error('Тестовая ошибка');
});

const users = [
  { id: 1, name: 'Анна Иванова', email: 'anna@example.com', group: GROUP },
  { id: 2, name: 'Пётр Петров', email: 'petr@example.com', group: GROUP },
  { id: 3, name: 'Мария Сидорова', email: 'maria@example.com', group: GROUP },
];
let nextUserId = 4;

const usersRouter = new Router({ prefix: '/api/users' });

usersRouter.get('/', (ctx) => {
  ctx.body = users;
});

usersRouter.get('/:id', (ctx) => {
  const user = users.find((u) => u.id === Number(ctx.params.id));
  if (!user) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден', status: 404 };
    return;
  }
  ctx.body = user;
});

usersRouter.post('/', (ctx) => {
  const { name, email } = ctx.request.body || {};
  if (!name || !email) {
    ctx.status = 400;
    ctx.body = { error: 'Поля name и email обязательны', status: 400 };
    return;
  }
  const user = { id: nextUserId++, name, email };
  users.push(user);
  ctx.status = 201;
  ctx.body = user;
});

usersRouter.put('/:id', (ctx) => {
  const user = users.find((u) => u.id === Number(ctx.params.id));
  if (!user) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден', status: 404 };
    return;
  }
  const { name, email } = ctx.request.body || {};
  if (!name || !email) {
    ctx.status = 400;
    ctx.body = { error: 'Поля name и email обязательны', status: 400 };
    return;
  }
  user.name = name;
  user.email = email;
  ctx.body = user;
});

usersRouter.delete('/:id', (ctx) => {
  const index = users.findIndex((u) => u.id === Number(ctx.params.id));
  if (index === -1) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден', status: 404 };
    return;
  }
  const [removed] = users.splice(index, 1);
  ctx.body = removed;
});

const FIRST_NAMES = ['Александр', 'Анна', 'Дмитрий', 'Мария', 'Иван', 'Елена', 'Андрей', 'Ольга', 'Сергей', 'Татьяна', 'Никита', 'Юлия'];
const LAST_NAMES = ['Иванов', 'Петров', 'Сидоров', 'Кузнецов', 'Смирнов', 'Волков', 'Морозов', 'Новиков', 'Фёдоров', 'Егоров'];
const STUDENT_GROUPS = ['478', '479', '480', '481'];

const students = [];
let nextStudentId = 1;

for (let i = 0; i < 50; i++) {
  const name = `${LAST_NAMES[i % LAST_NAMES.length]} ${FIRST_NAMES[i % FIRST_NAMES.length]}`;
  students.push({
    id: nextStudentId++,
    name,
    group: STUDENT_GROUPS[i % STUDENT_GROUPS.length],
    course: (i % 4) + 1,
  });
}

const studentsRouter = new Router({ prefix: '/students' });

studentsRouter.get('/', (ctx) => {
  let list = [...students];
  const { group, search, sort, limit, offset } = ctx.query;

  if (group) list = list.filter((s) => String(s.group) === String(group));
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((s) => s.name.toLowerCase().includes(q));
  }
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  else if (sort === '-name') list.sort((a, b) => b.name.localeCompare(a.name, 'ru'));
  else if (sort === 'course') list.sort((a, b) => a.course - b.course);

  const total = list.length;
  const lim = Number(limit) || 10;
  const off = Number(offset) || 0;
  ctx.body = { total, limit: lim, offset: off, data: list.slice(off, off + lim) };
});

studentsRouter.get('/:id', (ctx) => {
  const student = students.find((s) => s.id === Number(ctx.params.id));
  if (!student) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден', status: 404 };
    return;
  }
  ctx.body = student;
});

studentsRouter.post('/', (ctx) => {
  const { name, group, course } = ctx.request.body || {};
  if (!name || !group) {
    ctx.status = 400;
    ctx.body = { error: 'Поля name и group обязательны', status: 400 };
    return;
  }
  const student = { id: nextStudentId++, name, group, course: course || 1 };
  students.push(student);
  ctx.status = 201;
  ctx.body = student;
});

studentsRouter.put('/:id', (ctx) => {
  const student = students.find((s) => s.id === Number(ctx.params.id));
  if (!student) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден', status: 404 };
    return;
  }
  const { name, group, course } = ctx.request.body || {};
  if (!name || !group) {
    ctx.status = 400;
    ctx.body = { error: 'Поля name и group обязательны', status: 400 };
    return;
  }
  student.name = name;
  student.group = group;
  student.course = course || student.course;
  ctx.body = student;
});

studentsRouter.delete('/:id', (ctx) => {
  const index = students.findIndex((s) => s.id === Number(ctx.params.id));
  if (index === -1) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден', status: 404 };
    return;
  }
  const [removed] = students.splice(index, 1);
  ctx.body = removed;
});

app.use(mainRouter.routes()).use(mainRouter.allowedMethods());
app.use(usersRouter.routes()).use(usersRouter.allowedMethods());
app.use(studentsRouter.routes()).use(studentsRouter.allowedMethods());

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
});
