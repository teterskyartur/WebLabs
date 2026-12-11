#!/usr/bin/env node
const { Command } = require('commander');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;
const TYPES = ['html', 'pdf', 'json', 'csv'];

const program = new Command();

program
  .name('my-cli')
  .description('CLI-приложение для лабораторной работы №17')
  .version('1.0.0')
  .option('-v, --verbose', 'подробный вывод');

function log(verbose, message) {
  if (verbose) console.log(`[VERBOSE] ${message}`);
}

program
  .command('generate')
  .description('сгенерировать отчёт')
  .option('-t, --type <type>', 'тип отчёта', 'html')
  .option('-o, --output <path>', 'путь для сохранения')
  .option('-f, --force', 'перезаписать существующий файл')
  .option('--dry-run', 'показать что будет сделано без выполнения')
  .action((options) => {
    const verbose = program.opts().verbose;
    if (!TYPES.includes(options.type)) {
      console.error(`Ошибка: недопустимый тип отчёта "${options.type}".`);
      console.error(`Допустимые значения: ${TYPES.join(', ')}`);
      process.exitCode = 1;
      return;
    }
    const output = options.output || `./output.${options.type}`;
    if (options.dryRun) {
      console.log(`[DRY-RUN] Будет сгенерирован отчёт типа: ${options.type}`);
      console.log(`[DRY-RUN] Файл будет сохранён в: ${output}`);
      console.log('[DRY-RUN] Действия не выполнены (режим проверки)');
      return;
    }
    log(verbose, 'Запуск генерации отчёта...');
    log(verbose, `Тип отчёта: ${options.type}`);
    log(verbose, `Путь сохранения: ${output}`);
    if (options.force) log(verbose, 'Существующий файл будет перезаписан');
    console.log(`Отчёт успешно сгенерирован: ${output}`);
  });

program
  .command('convert')
  .description('конвертировать файл')
  .option('-i, --input <path>', 'входной файл')
  .option('-o, --output <path>', 'выходной файл')
  .option('--format <format>', 'формат результата', 'json')
  .action((options) => {
    const verbose = program.opts().verbose;
    log(verbose, `Конвертация ${options.input} -> ${options.output || 'stdout'}`);
    console.log(`Файл сконвертирован в формат: ${options.format}`);
  });

program
  .command('info')
  .description('информация о группе')
  .action(() => {
    console.log(`ФИО: ${FIO}`);
    console.log(`Группа: ${GROUP}`);
    console.log(`Вариант: ${VARIANT}`);
    console.log('Лабораторная работа: №17');
  });

program.parse(process.argv);
