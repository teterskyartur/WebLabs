const fs = require('fs');
const path = require('path');

function setupLogger(app) {
  const file = path.join(__dirname, 'logs.txt');

  const write = (event, data) => {
    const line = `[${new Date().toLocaleString('ru-RU')}] ${event}: ${data}\n`;
    fs.appendFile(file, line, (err) => {
      if (err) console.error('Ошибка записи в лог:', err.message);
    });
  };

  app.on('server:started', (port) => write('server:started', `порт ${port}`));
  app.on('request:received', ({ method, url }) => write('request:received', `${method} ${url}`));
  app.on('server:stopped', () => write('server:stopped', ''));
}

module.exports = { setupLogger };
