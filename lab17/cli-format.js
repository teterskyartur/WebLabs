#!/usr/bin/env node
const fs = require('fs');
const chalk = require('chalk');
const ora = require('ora');
const cliProgress = require('cli-progress');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

function parseArgs(argv) {
  const args = { files: [], output: null, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--files') {
      i += 1;
      while (i < argv.length && !argv[i].startsWith('--')) {
        args.files.push(argv[i]);
        i += 1;
      }
      i -= 1;
    } else if (token === '--output') {
      i += 1;
      args.output = argv[i];
    } else if (token === '--verbose') {
      args.verbose = true;
    }
  }
  return args;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.files.length === 0) {
    process.stderr.write(`${chalk.red('Ошибка:')} укажите файлы через --files\n`);
    return 1;
  }

  const spinner = ora({ text: 'Поиск файлов...', stream: process.stderr }).start();
  await sleep(300);

  const existing = args.files.filter((file) => fs.existsSync(file));
  const missing = args.files.filter((file) => !fs.existsSync(file));
  spinner.succeed(`Найдено файлов: ${existing.length} из ${args.files.length}`);

  if (existing.length > 0) {
    const bar = new cliProgress.SingleBar({
      format: `Обработка [${chalk.cyan('{bar}')}] {percentage}% | {value}/{total} | ETA: {eta}s`,
      stream: process.stderr,
      clearOnComplete: false,
    }, cliProgress.Presets.shades_classic);
    bar.start(existing.length, 0);
    for (let i = 0; i < existing.length; i += 1) {
      await sleep(150);
      bar.update(i + 1);
    }
    bar.stop();
  }

  missing.forEach((file) => {
    process.stderr.write(`${chalk.yellow('Пропущен')} ${file}: файл не найден\n`);
  });

  const result = {
    student: FIO,
    group: GROUP,
    variant: VARIANT,
    processed: existing,
    skipped: missing,
  };

  if (args.output) {
    fs.writeFileSync(args.output, JSON.stringify(result, null, 2), 'utf8');
    process.stderr.write(`${chalk.green('Результат сохранён:')} ${args.output}\n`);
  } else {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  }

  if (args.verbose) {
    process.stderr.write(`${chalk.blue('Обработано')} ${existing.length}, ${chalk.yellow('пропущено')} ${missing.length}\n`);
  }

  return missing.length > 0 ? 1 : 0;
}

main().then((code) => {
  process.exitCode = code;
});
