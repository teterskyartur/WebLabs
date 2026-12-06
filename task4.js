const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const readline = require('readline');

const VARIANT = 19;
const FILE = path.join(process.cwd(), 'data_19.txt');
const OUT = path.join(process.cwd(), 'processed_19.txt');
const TOTAL_LINES = 100000;

async function generate() {
  const stream = fs.createWriteStream(FILE, { encoding: 'utf8' });
  for (let i = 1; i <= TOTAL_LINES; i++) {
    const num = Math.floor(Math.random() * 1000) + 1;
    if (!stream.write(`${i}, ${num}, Вариант ${VARIANT}\n`)) {
      await new Promise(resolve => stream.once('drain', resolve));
    }
  }
  await new Promise((resolve, reject) => {
    stream.end(resolve);
    stream.on('error', reject);
  });
  console.log(`Сгенерировано ${TOTAL_LINES} строк в data_19.txt`);
}

async function main() {
  try {
    if (!fs.existsSync(FILE)) {
      await generate();
    }

    const numbers = [];
    let count = 0;
    let sum = 0;
    let max = -Infinity;
    let min = Infinity;
    let nextMark = 10;

    const stream = fs.createReadStream(FILE, { highWaterMark: 64 * 1024 });
    const rl = readline.createInterface({ input: stream });

    for await (const line of rl) {
      if (!line.trim()) continue;
      const num = Number(line.split(',')[1]);
      numbers.push(num);
      count++;
      sum += num;
      if (num > max) max = num;
      if (num < min) min = num;

      const percent = (count / TOTAL_LINES) * 100;
      if (percent >= nextMark) {
        console.log(`Прогресс: ${Math.floor(percent)}%`);
        nextMark += 10;
      }
    }

    numbers.sort((a, b) => a - b);
    const mid = Math.floor(numbers.length / 2);
    const median = numbers.length % 2
      ? numbers[mid]
      : (numbers[mid - 1] + numbers[mid]) / 2;
    const average = sum / count;

    const result =
      `Количество строк: ${count}\n` +
      `Сумма: ${sum}\n` +
      `Среднее: ${average.toFixed(2)}\n` +
      `Максимум: ${max}\n` +
      `Минимум: ${min}\n` +
      `Медиана: ${median}\n`;

    await fsp.writeFile(OUT, result, 'utf8');

    console.log('--- Результаты ---');
    console.log(result.trimEnd());
    console.log('\nРезультат сохранён в processed_19.txt');
  } catch (err) {
    console.error('Ошибка:', err.message);
  }
}

main();
