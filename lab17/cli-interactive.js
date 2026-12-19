#!/usr/bin/env node
const { Command } = require('commander');
const inquirer = require('inquirer');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const program = new Command();

program
  .name('my-cli')
  .description('CLI-приложение для лабораторной работы №17')
  .version('1.0.0');

program
  .command('init')
  .description('инициализировать проект')
  .option('--name <name>', 'название проекта')
  .option('--type <type>', 'тип проекта: web, cli, lib, service')
  .option('--typescript', 'использовать TypeScript')
  .option('--prettier', 'использовать Prettier')
  .option('--git', 'инициализировать Git')
  .option('--no-interactive', 'отключить интерактивный режим')
  .action(async (options) => {
    const interactive = options.interactive && process.stdin.isTTY;

    let answers;

    if (interactive) {
      answers = await inquirer.prompt([
        { type: 'input', name: 'name', message: 'Введите название проекта:', default: options.name || 'my-project' },
        {
          type: 'list',
          name: 'type',
          message: 'Выберите тип проекта:',
          choices: [
            { name: 'Web-приложение', value: 'web' },
            { name: 'CLI-утилита', value: 'cli' },
            { name: 'Библиотека', value: 'lib' },
            { name: 'Микросервис', value: 'service' },
          ],
        },
        {
          type: 'checkbox',
          name: 'features',
          message: 'Выберите дополнительные опции:',
          choices: [
            { name: 'TypeScript', value: 'typescript' },
            { name: 'ESLint', value: 'eslint' },
            { name: 'Prettier', value: 'prettier' },
            { name: 'Jest', value: 'jest' },
          ],
        },
        { type: 'confirm', name: 'git', message: 'Использовать Git?', default: true },
        { type: 'password', name: 'token', message: 'Введите токен доступа:', mask: '*' },
      ]);
    } else {
      const name = options.name;
      const type = options.type;
      if (!name || !type) {
        console.error('Ошибка: в неинтерактивном режиме необходимо указать --name и --type');
        process.exitCode = 1;
        return;
      }
      const features = [];
      if (options.typescript) features.push('typescript');
      if (options.prettier) features.push('prettier');
      answers = { name, type, features, git: Boolean(options.git) };
    }

    const typeNames = { web: 'Web-приложение', cli: 'CLI-утилита', lib: 'Библиотека', service: 'Микросервис' };
    console.log(`Проект "${answers.name}" успешно инициализирован!`);
    console.log(`Тип: ${typeNames[answers.type] || answers.type}`);
    console.log(`Опции: ${answers.features.length ? answers.features.join(', ') : 'нет'}`);
    console.log(`Git: ${answers.git ? 'да' : 'нет'}`);
    console.log(`Автор: ${FIO}, группа ${GROUP}, вариант ${VARIANT}`);
  });

program.parse(process.argv);
