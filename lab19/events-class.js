const EventEmitter = require('events');

const GROUP = '478';

class DatabaseConnection extends EventEmitter {
  connect() {
    console.log('[EVENT] Подключение к БД...');
    this.emit('connect');
  }

  query(sql) {
    console.log(`[EVENT] Выполнение запроса: ${sql}`);
    const result = sql.trim().toUpperCase().startsWith('SELECT') ? '50 записей' : '1 запись добавлена';
    this.emit('query', sql, result);
  }

  close() {
    console.log('[EVENT] Закрытие соединения');
    this.emit('close');
  }

  fail(message) {
    this.emit('error', new Error(message));
  }
}

console.log(`=== DatabaseConnection (группа ${GROUP}) ===`);
const db = new DatabaseConnection();

db.on('connect', () => console.log('[EVENT] Соединение установлено'));
db.on('query', (sql, result) => console.log(`[EVENT] Результат: ${result}`));
db.on('close', () => console.log('[EVENT] Соединение закрыто'));
db.on('error', (err) => console.log(`[EVENT] Ошибка обработана: ${err.message}`));

db.connect();
db.query('SELECT * FROM students');
db.query('INSERT INTO students');
db.close();

console.log('=== Демонстрация ошибки ===');
db.fail('Connection timeout');

console.log('=== Ошибка без слушателя error ===');
const db2 = new DatabaseConnection();
try {
  db2.emit('error', new Error('Слушатель error не задан'));
} catch (err) {
  console.log(`Перехвачено исключение: ${err.message}`);
}
