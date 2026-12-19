#!/usr/bin/env node
const { Readable, Transform, Writable, pipeline } = require('stream');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

class UpperCaseTransform extends Transform {
  _transform(chunk, encoding, callback) {
    callback(null, `[${GROUP}] ${chunk.toString().toUpperCase()}`);
  }
}

class JsonParserTransform extends Transform {
  constructor() {
    super({ writableObjectMode: false, readableObjectMode: true });
  }

  _transform(chunk, encoding, callback) {
    try {
      callback(null, JSON.parse(chunk.toString()));
    } catch (err) {
      callback(err);
    }
  }
}

class FilterTransform extends Transform {
  constructor(predicate) {
    super({ objectMode: true });
    this.predicate = predicate;
    this.passed = 0;
    this.dropped = 0;
  }

  _transform(record, encoding, callback) {
    if (this.predicate(record)) {
      this.passed += 1;
      callback(null, record);
    } else {
      this.dropped += 1;
      callback();
    }
  }
}

class CollectWritable extends Writable {
  constructor(onRecord) {
    super({ objectMode: true });
    this.onRecord = onRecord;
  }

  _write(record, encoding, callback) {
    this.onRecord(record);
    callback();
  }
}

const JSON_LINES = [
  '{"id":1,"name":"Иван","group":"478"}',
  '{"id":2,"name":"Мария","group":"479"}',
  '{"id":3,"name":"Петр","group":"478"}',
  '{"id":4,"name":"Анна","group":"478"}',
];

function runChain(...streams) {
  return new Promise((resolve, reject) => {
    pipeline(...streams, (err) => (err ? reject(err) : resolve()));
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function demoUpperCase() {
  console.log('=== Демонстрация Transform-потока ===');
  const samples = ['группа 478', 'студент тетерский'];
  const upper = new UpperCaseTransform();
  upper.on('data', (chunk) => console.log(`Выход: "${chunk.toString()}"`));
  samples.forEach((sample) => {
    console.log(`Вход: "${sample}"`);
    upper.write(sample);
  });
  upper.end();
  await delay(100);
}

async function demoObjectMode() {
  console.log('=== Демонстрация Object Mode ===');
  await runChain(
    Readable.from(JSON_LINES),
    new JsonParserTransform(),
    new CollectWritable((record) => console.log(`[OBJECT] ${JSON.stringify(record)}`))
  );
  const filter = new FilterTransform((record) => record.group === GROUP);
  console.log(`После фильтрации (только ${GROUP}):`);
  await runChain(
    Readable.from(JSON_LINES),
    new JsonParserTransform(),
    filter,
    new CollectWritable((record) => console.log(`[OBJECT] ${JSON.stringify(record)}`))
  );
  console.log(`Пропущено записей: ${filter.passed}, отфильтровано: ${filter.dropped}`);
}

async function demoAsync() {
  console.log('=== Демонстрация async iterator ===');
  const readable = Readable.from(['Данные 1', 'Данные 2', 'Данные 3']);
  let index = 0;
  for await (const chunk of readable) {
    index += 1;
    console.log(`[ASYNC] Получен чанк ${index}: "${chunk}"`);
  }
  console.log('[ASYNC] Поток завершён');
}

async function demoChain() {
  console.log('=== Цепочка Transform ===');
  console.log('Читаем -> UpperCase -> Filter -> Записываем');
  const lines = [];
  for (let i = 1; i <= 10; i += 1) {
    const group = i % 3 === 0 ? '479' : GROUP;
    lines.push(`student ${i} group ${group}`);
  }
  const filter = new FilterTransform((record) => String(record).includes(`GROUP ${GROUP}`));
  await runChain(
    Readable.from(lines),
    new UpperCaseTransform(),
    filter,
    new CollectWritable(() => {})
  );
  console.log(`Обработано ${lines.length} строк, прошло фильтр ${filter.passed}, отфильтровано ${filter.dropped}`);
}

async function main() {
  console.log(`Студент: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
  await demoUpperCase();
  await demoObjectMode();
  await demoAsync();
  await demoChain();
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exitCode = 1;
});
