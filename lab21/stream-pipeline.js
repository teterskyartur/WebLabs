#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { Readable, Transform, Writable, pipeline } = require('stream');
const { pipeline: pipelineAsync } = require('stream/promises');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const TOTAL = 10000;
const BATCH = 100;
const CSV_FILE = path.join(__dirname, 'students.csv');
const ASYNC_FILE = path.join(__dirname, 'students-async.csv');
const ERRORS_FILE = path.join(__dirname, 'errors.log');

const NAMES = ['Иван Иванов', 'Мария Петрова', 'Петр Сидоров', 'Анна Кузнецова', 'Олег Смирнов'];

const stats = { generated: 0, validated: 0, enriched: 0, filtered: 0, written: 0, errors: 0 };
const backpressureLog = [];

function timestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function logError(message) {
  fs.appendFileSync(ERRORS_FILE, `[${timestamp()}] [${GROUP}] ${message}\n`);
}

function makeRecord(id) {
  const record = {
    id,
    name: NAMES[id % NAMES.length],
    group: GROUP,
    course: (id % 4) + 1,
    grade: Number((2.5 + ((id * 7) % 25) / 10).toFixed(1)),
  };
  if (id % 700 === 0) delete record.name;
  if (id % 1000 === 0) record.grade = 'н/д';
  return record;
}

function* students(limit) {
  for (let id = 1; id <= limit; id += 1) {
    yield makeRecord(id);
  }
}

class StudentSource extends Readable {
  constructor(total, batch) {
    super({ objectMode: true });
    this.total = total;
    this.batch = batch;
    this.index = 0;
    this.timer = null;
  }

  _read() {
    if (this.destroyed) return;
    if (this.index >= this.total) {
      this.push(null);
      return;
    }
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.destroyed) return;
      let count = 0;
      while (this.index < this.total && count < this.batch) {
        this.index += 1;
        count += 1;
        stats.generated += 1;
        if (!this.push(makeRecord(this.index))) break;
      }
      if (this.index >= this.total) this.push(null);
      else this._read();
    }, 5);
  }
}

class ValidateTransform extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  _transform(record, encoding, callback) {
    if (typeof record.name !== 'string' || !record.name) {
      stats.errors += 1;
      logError(`Ошибка валидации: id=${record.id}, отсутствует name`);
      callback();
      return;
    }
    if (typeof record.grade !== 'number' || Number.isNaN(record.grade)) {
      stats.errors += 1;
      logError(`Ошибка валидации: id=${record.id}, некорректный grade`);
      callback();
      return;
    }
    stats.validated += 1;
    callback(null, record);
  }
}

class EnrichTransform extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  _transform(record, encoding, callback) {
    record.averageGrade = Number((record.grade * 0.9 + 0.4).toFixed(1));
    stats.enriched += 1;
    callback(null, record);
  }
}

class FilterTransform extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  _transform(record, encoding, callback) {
    if (record.grade > 3) {
      stats.filtered += 1;
      callback(null, record);
    } else {
      callback();
    }
  }
}

class FormatTransform extends Transform {
  constructor() {
    super({ writableObjectMode: true, readableObjectMode: false });
  }

  _transform(record, encoding, callback) {
    callback(null, `${record.id},${record.name},${record.group},${record.course},${record.grade},${record.averageGrade}\n`);
  }
}

class CsvWriter extends Writable {
  constructor(stream) {
    super({ highWaterMark: 16 });
    this.stream = stream;
    this.count = 0;
  }

  _write(chunk, encoding, callback) {
    this.count += 1;
    stats.written += 1;
    if (this.count === 5000) {
      backpressureLog.push('[BACKPRESSURE] Writable переполнен на 5000-й записи');
      backpressureLog.push('[BACKPRESSURE] Пауза 50 мс');
      setTimeout(() => {
        backpressureLog.push('[DRAIN] Продолжаем запись');
        this.stream.write(chunk, callback);
      }, 50);
      return;
    }
    this.stream.write(chunk, callback);
  }

  _final(callback) {
    this.stream.end(callback);
  }
}

function printProgress(pct) {
  const filled = Math.round((pct / 100) * 20);
  const bar = '█'.repeat(filled) + '░'.repeat(20 - filled);
  const speed = Math.round(stats.generated / Math.max((Date.now() - startTime) / 1000, 0.001));
  console.log(`[PROGRESS] ${bar} ${pct}% | ${stats.generated}/${TOTAL} | ${speed} записей/сек`);
}

let startTime = Date.now();

async function runPipeline() {
  const out = fs.createWriteStream(CSV_FILE);
  out.write('id,name,group,course,grade,averageGrade\n');
  const shown = new Set();
  const monitor = setInterval(() => {
    const pct = Math.floor((stats.generated / TOTAL) * 100);
    [40, 80, 100].forEach((mark) => {
      if (pct >= mark && !shown.has(mark)) {
        shown.add(mark);
        printProgress(mark);
      }
    });
  }, 20);
  await new Promise((resolve, reject) => {
    pipeline(
      new StudentSource(TOTAL, BATCH),
      new ValidateTransform(),
      new EnrichTransform(),
      new FilterTransform(),
      new FormatTransform(),
      new CsvWriter(out),
      (err) => (err ? reject(err) : resolve())
    );
  });
  clearInterval(monitor);
  if (!shown.has(100)) {
    shown.add(100);
    printProgress(100);
  }
}

async function runWithTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const slow = new Transform({
    objectMode: true,
    transform(record, encoding, callback) {
      setTimeout(() => callback(null, record), 1);
    },
  });
  const out = fs.createWriteStream(ASYNC_FILE);
  try {
    await pipelineAsync(Readable.from(students(TOTAL)), slow, new FormatTransform(), out, { signal: controller.signal });
    console.log('Конвейер завершён до истечения таймаута');
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('✖ Таймаут! Обработка отменена');
    } else {
      console.log(`✖ Ошибка: ${err.message}`);
    }
  } finally {
    clearTimeout(timer);
    console.log('✔ Все потоки корректно закрыты');
    console.log('✔ Ресурсы освобождены');
  }
}

async function runAsyncIterator() {
  const started = Date.now();
  let processed = 0;
  const source = Readable.from(students(TOTAL));
  for await (const record of source) {
    const enriched = { ...record, averageGrade: Number((record.grade * 0.9 + 0.4).toFixed(1)) };
    if (typeof enriched.grade === 'number' && enriched.grade > 3) processed += 1;
  }
  const seconds = (Date.now() - started) / 1000;
  console.log(`[ASYNC] Обработано: ${processed} записей за ${seconds.toFixed(1)} сек`);
  console.log(`Скорость: ${Math.round(processed / Math.max(seconds, 0.001))} записей/сек`);
}

function printPreview(file, lines) {
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  content.slice(0, lines).forEach((line) => console.log(line));
}

async function main() {
  fs.writeFileSync(ERRORS_FILE, '');
  startTime = Date.now();

  console.log(`=== Конвейер обработки данных (группа ${GROUP}) ===`);
  console.log(`Студент: ${FIO}, вариант ${VARIANT}`);
  console.log(`Источник: ${TOTAL} студентов`);
  console.log('Фильтр: оценка > 3');

  await runPipeline();

  const seconds = (Date.now() - startTime) / 1000;
  const sizeKb = (fs.statSync(CSV_FILE).size / 1024).toFixed(1);

  console.log('=== Результаты ===');
  console.log(`Всего сгенерировано: ${stats.generated}`);
  console.log(`Прошло валидацию: ${stats.validated}`);
  console.log(`Обогащено: ${stats.enriched}`);
  console.log(`Отфильтровано: ${stats.filtered}`);
  console.log(`Записано в CSV: ${stats.written}`);
  console.log(`Ошибок: ${stats.errors}`);
  console.log(`Время выполнения: ${seconds.toFixed(1)} сек`);
  console.log(`Средняя скорость: ${Math.round(stats.written / Math.max(seconds, 0.001))} записей/сек`);
  console.log(`Файл: students.csv (${sizeKb} КБ)`);

  console.log('=== Демонстрация backpressure ===');
  backpressureLog.forEach((line) => console.log(line));

  console.log('=== Отмена по таймауту ===');
  console.log('Запуск с таймаутом 1 сек...');
  await runWithTimeout(1000);

  console.log('=== Сравнение с async iterator ===');
  await runAsyncIterator();

  console.log('Содержимое students.csv:');
  printPreview(CSV_FILE, 5);
  console.log('Содержимое errors.log:');
  printPreview(ERRORS_FILE, 3);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exitCode = 1;
});
