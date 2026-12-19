#!/usr/bin/env node
const { Writable } = require('stream');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

class LogStream extends Writable {
  constructor(options) {
    super(options);
    this.count = 0;
  }

  _write(chunk, encoding, callback) {
    this.count += 1;
    console.log(`[WRITE] ${chunk.toString().trim()}`);
    setTimeout(callback, 100);
  }
}

const data = [
  `Группа: ${GROUP}`,
  `Студент: ${FIO}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

console.log('=== Демонстрация Writable-потока ===');

const stream = new LogStream({ highWaterMark: 16 });

stream.on('drain', () => console.log('[DRAIN] Буфер освобождён, продолжаем запись'));
stream.on('finish', () => {
  console.log(`[FINISH] Все данные записаны`);
  console.log(`Всего записано: ${stream.count} чанков`);
  console.log(`Вариант: ${VARIANT}`);
});
stream.on('error', (err) => console.error(`[ERROR] ${err.message}`));

let index = 0;

function writeNext() {
  if (index >= data.length) {
    stream.end();
    return;
  }
  const ok = stream.write(`${data[index]}\n`);
  console.log(`write() вернул: ${ok}${ok ? '' : ' <- буфер переполнен!'}`);
  index += 1;
  if (ok) {
    writeNext();
  } else {
    stream.once('drain', writeNext);
  }
}

writeNext();
