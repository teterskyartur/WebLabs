const os = require('os');

const GROUP = '478';
const GB = 1024 ** 3;
const toGb = (bytes) => (bytes / GB).toFixed(2);

const cpus = os.cpus();

console.log('=== Информация о процессоре ===');
console.log(`Количество логических ядер: ${cpus.length}`);
console.log(`Модель процессора: ${cpus[0].model.trim()}`);
cpus.forEach((cpu, i) => console.log(`Ядро ${i + 1}: ${cpu.speed} МГц`));
const avgSpeed = Math.round(cpus.reduce((sum, c) => sum + c.speed, 0) / cpus.length);
console.log(`Средняя частота: ${avgSpeed} МГц`);

console.log('=== Информация о памяти ===');
const total = os.totalmem();
const free = os.freemem();
const used = total - free;
console.log(`Общий объём: ${toGb(total)} ГБ`);
console.log(`Свободно: ${toGb(free)} ГБ`);
console.log(`Использовано: ${toGb(used)} ГБ (${((used / total) * 100).toFixed(1)}%)`);

console.log('=== Средняя загрузка системы ===');
if (os.platform() === 'win32') {
  console.log('Средняя загрузка недоступна в Windows (os.loadavg() всегда возвращает нули)');
} else {
  const [l1, l5, l15] = os.loadavg();
  console.log(`За 1 мин: ${l1.toFixed(2)}, за 5 мин: ${l5.toFixed(2)}, за 15 мин: ${l15.toFixed(2)}`);
}

console.log(`Группа: ${GROUP}`);
if ((free / total) * 100 < 20) {
  console.log('ПРЕДУПРЕЖДЕНИЕ: свободной памяти меньше 20%');
} else {
  console.log('Память в норме');
}
