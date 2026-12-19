#!/usr/bin/env node
const { Readable } = require('stream');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

class InfoStream extends Readable {
  constructor(items) {
    super();
    this.items = items;
    this.index = 0;
  }

  _read() {
    if (this.index < this.items.length) {
      this.push(`${this.items[this.index]}\n`);
      this.index += 1;
    } else {
      this.push(null);
    }
  }
}

const chunks = [
  `Группа: ${GROUP}`,
  `Студент: ${FIO}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

let count = 0;
let size = 0;

console.log('=== Демонстрация Readable-потока ===');

const stream = new InfoStream(chunks);

stream.on('data', (chunk) => {
  count += 1;
  size += chunk.length;
  console.log(`[CHUNK ${count}] ${chunk.toString().trim()}`);
});

stream.on('end', () => {
  console.log('[END] Поток завершён');
  console.log(`Всего получено чанков: ${count}`);
  console.log(`Общий размер данных: ${size} байт`);
  console.log(`Вариант: ${VARIANT}`);
});

stream.on('error', (err) => {
  console.error(`[ERROR] ${err.message}`);
});
