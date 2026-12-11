#!/usr/bin/env node
const { Command } = require('commander');
const { fail } = require('../utils/output');

const init = require('../commands/init');
const build = require('../commands/build');
const test = require('../commands/test');
const deploy = require('../commands/deploy');

process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

const program = new Command();

program
  .name('my-cli')
  .description('CLI-приложение (лабораторная работа №17)')
  .version('1.0.0');

init(program);
build(program);
test(program);
deploy(program);

program.parse(process.argv);
