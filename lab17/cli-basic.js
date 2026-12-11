#!/usr/bin/env node
const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

const [command, ...args] = process.argv.slice(2);

function showHelp() {
  console.log('Использование: my-cli <команда> [аргументы]');
  console.log('Доступные команды:');
  console.log('  greet <имя> - поприветствовать пользователя');
  console.log('  info        - вывести информацию о группе');
}

function greet(name) {
  if (!name) {
    console.error('Ошибка: не указано имя');
    console.error('Для справки используйте: my-cli --help');
    return 1;
  }
  console.log(`Привет, ${name}! Добро пожаловать в CLI-приложение группы ${GROUP}.`);
  return 0;
}

function info() {
  console.log(`ФИО: ${FIO}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`Вариант: ${VARIANT}`);
  console.log('Лабораторная работа: №17');
  console.log(`Тема: Создание CLI-приложений`);
  console.log(`Дата: ${new Date().toISOString().slice(0, 10)}`);
  return 0;
}

function main() {
  if (!command || command === '--help' || command === '-h') {
    showHelp();
    return 0;
  }
  if (command === '--version' || command === '-V') {
    console.log('1.0.0');
    return 0;
  }
  if (command === 'greet') return greet(args[0]);
  if (command === 'info') return info();

  console.error(`Ошибка: неизвестная команда "${command}"`);
  console.error('Для справки используйте: my-cli --help');
  return 1;
}

process.exitCode = main();
