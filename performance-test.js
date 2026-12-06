const fs = require('fs');
const path = require('path');
const util = require('util');

const writeFileP = util.promisify(fs.writeFile);
const DIR = path.join(process.cwd(), 'perf-test-data');
const COUNT = 300;

if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });

async function time(label, fn) {
  const start = process.hrtime.bigint();
  await fn();
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  console.log(`${label}: ${ms.toFixed(1)} мс`);
}

function runSync() {
  for (let i = 0; i < COUNT; i++) {
    fs.writeFileSync(path.join(DIR, `sync_${i}.txt`), `данные ${i}`);
  }
  return Promise.resolve();
}

function runCallbacks() {
  return new Promise((resolve, reject) => {
    let done = 0;
    for (let i = 0; i < COUNT; i++) {
      fs.writeFile(path.join(DIR, `cb_${i}.txt`), `данные ${i}`, (err) => {
        if (err) return reject(err);
        if (++done === COUNT) resolve();
      });
    }
  });
}

function runPromises() {
  const jobs = [];
  for (let i = 0; i < COUNT; i++) {
    jobs.push(writeFileP(path.join(DIR, `pr_${i}.txt`), `данные ${i}`));
  }
  return Promise.all(jobs);
}

async function main() {
  console.log(`=== Сравнение производительности (${COUNT} файлов) ===`);
  await time('Синхронный', runSync);
  await time('Колбэки  ', runCallbacks);
  await time('Промисы  ', runPromises);
  console.log('\nГотово. Файлы созданы в', DIR);
}

main().catch((err) => console.error('Ошибка:', err.message));
