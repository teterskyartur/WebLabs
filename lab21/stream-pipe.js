#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Transform, pipeline } = require('stream');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lab21-pipe-'));
const INPUT = path.join(DIR, 'input.txt');

fs.writeFileSync(INPUT, `${FIO}\nГруппа: ${GROUP}\nВариант: ${VARIANT}\nЛабораторная работа №21\nТема: Потоки в Node.js\n`, 'utf8');

function pipeCopy(source, target) {
  return new Promise((resolve) => {
    const rs = fs.createReadStream(source);
    const ws = fs.createWriteStream(target);
    ws.on('finish', () => resolve(ws));
    rs.pipe(ws);
  });
}

function pipeWithError() {
  return new Promise((resolve) => {
    const rs = fs.createReadStream(path.join(DIR, 'missing.txt'));
    const ws = fs.createWriteStream(path.join(DIR, 'output-pipe-error.txt'));
    ws.on('open', () => {});
    rs.pipe(ws);
    rs.on('error', (err) => {
      console.log(`Ошибка: ${err.code} ${err.message}`);
      console.log(`Целевой поток закрыт: ${ws.destroyed}`);
      console.log('Внимание: pipe() не закрыл целевой поток, возможна утечка');
      ws.destroy();
      resolve();
    });
  });
}

function pipelineCopy(source, target) {
  return new Promise((resolve, reject) => {
    pipeline(fs.createReadStream(source), fs.createWriteStream(target), (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function pipelineWithError() {
  return new Promise((resolve) => {
    pipeline(
      fs.createReadStream(path.join(DIR, 'missing.txt')),
      fs.createWriteStream(path.join(DIR, 'output-pipeline-error.txt')),
      (err) => {
        if (err) {
          console.log(`Ошибка: ${err.code} ${err.message}`);
          console.log('Все потоки автоматически закрыты');
          console.log('Утечек нет');
        } else {
          console.log('Копирование завершено');
        }
        resolve();
      }
    );
  });
}

async function main() {
  console.log('=== Демонстрация pipe() ===');
  console.log(`Чтение: ${INPUT}`);
  const outPipe = path.join(DIR, 'output-pipe.txt');
  await pipeCopy(INPUT, outPipe);
  console.log(`Копирование завершено: ${outPipe}`);
  console.log(`Размер: ${fs.statSync(outPipe).size} байт`);

  console.log('=== Демонстрация pipe() с ошибкой ===');
  await pipeWithError();

  console.log('=== Демонстрация pipeline() ===');
  const outPipeline = path.join(DIR, 'output-pipeline.txt');
  await pipelineCopy(INPUT, outPipeline);
  console.log(`Копирование завершено: ${outPipeline}`);

  console.log('=== Демонстрация pipeline() с ошибкой ===');
  await pipelineWithError();

  console.log('=== Цепочка потоков ===');
  const upper = new Transform({
    transform(chunk, encoding, callback) {
      callback(null, chunk.toString().toUpperCase());
    },
  });
  const reverse = new Transform({
    transform(chunk, encoding, callback) {
      callback(null, chunk.toString().split('').reverse().join(''));
    },
  });
  const chainOut = path.join(DIR, 'output-chain.txt');
  await pipelineCopy(INPUT, chainOut);
  await new Promise((resolve, reject) => {
    pipeline(fs.createReadStream(INPUT), upper, reverse, fs.createWriteStream(chainOut), (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
  console.log(`${INPUT} -> uppercase -> reverse -> ${chainOut}`);
  console.log('Обработка завершена');
  console.log(`Содержимое ${chainOut}:`);
  console.log(fs.readFileSync(chainOut, 'utf8').split('\n').reverse().join('\n'));
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exitCode = 1;
});
