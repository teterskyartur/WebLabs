const os = require('os');
const fs = require('fs');

const GROUP = '478';
const GB = 1024 ** 3;

function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function cpuTimes() {
  return os.cpus().map((cpu) => ({
    idle: cpu.times.idle,
    total: cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq,
  }));
}

function cpuLoad(prev, curr) {
  let idleDiff = 0;
  let totalDiff = 0;
  for (let i = 0; i < curr.length; i++) {
    idleDiff += curr[i].idle - prev[i].idle;
    totalDiff += curr[i].total - prev[i].total;
  }
  return totalDiff === 0 ? 0 : ((totalDiff - idleDiff) / totalDiff) * 100;
}

function logWarning(message) {
  fs.appendFileSync('monitor.log', `[${timestamp()}] [${GROUP}] Предупреждение: ${message}\n`);
}

console.log('=== Первичный сбор данных ===');
console.log(`Платформа: ${os.platform()}, архитектура: ${os.arch()}, ядер: ${os.cpus().length}`);
console.log(`Память: ${(os.totalmem() / GB).toFixed(2)} ГБ всего, ${(os.freemem() / GB).toFixed(2)} ГБ свободно`);

console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);

let warnings = 0;
let prev = cpuTimes();

const timer = setInterval(() => {
  const curr = cpuTimes();
  const cpu = cpuLoad(prev, curr);
  prev = curr;

  const total = os.totalmem();
  const free = os.freemem();
  const ramUsed = ((total - free) / total) * 100;
  const freePercent = (free / total) * 100;

  let mark = '';
  if (cpu > 80) mark = ' ⚠⚠';
  else if (cpu > 50) mark = ' ⚠';

  process.stdout.write(`\rCPU: ${cpu.toFixed(1)}% | RAM: ${ramUsed.toFixed(1)}% (${(free / GB).toFixed(2)} ГБ свободно)${mark}   `);

  if (cpu > 80) {
    warnings++;
    logWarning(`критическая загрузка CPU ${cpu.toFixed(1)}%`);
  } else if (cpu > 50) {
    warnings++;
    logWarning(`высокая загрузка CPU ${cpu.toFixed(1)}%`);
  }

  if (freePercent < 10) {
    warnings++;
    logWarning(`свободной памяти меньше 10% (${freePercent.toFixed(1)}%)`);
  }
}, 2000);

process.on('SIGINT', () => {
  clearInterval(timer);
  console.log(`\nМониторинг остановлен. Предупреждений: ${warnings}`);
  process.exit(0);
});
