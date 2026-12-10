const os = require('os');

const GROUP = '478';

function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h} ч ${m} мин ${s} сек`;
}

function platformName(platform) {
  if (platform === 'win32') return 'Вы работаете в Windows';
  if (platform === 'linux') return 'Вы работаете в Linux';
  if (platform === 'darwin') return 'Вы работаете в macOS';
  return 'Неизвестная платформа';
}

const platform = os.platform();

console.log(`=== Информация о системе (группа ${GROUP}) ===`);
console.log(`Платформа: ${platform}`);
console.log(`Тип ОС: ${os.type()}`);
console.log(`Архитектура: ${os.arch()}`);
console.log(`Версия ОС: ${os.release()}`);
console.log(`Имя хоста: ${os.hostname()}`);
console.log(`Время работы: ${formatUptime(os.uptime())}`);
console.log(platformName(platform));
