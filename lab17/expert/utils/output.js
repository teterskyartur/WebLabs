const chalk = require('chalk');

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function success(message) {
  console.log(`${chalk.green('✔')} ${message}`);
}

function warn(message) {
  console.error(`${chalk.yellow('⚠')} ${message}`);
}

function error(message) {
  console.error(`${chalk.red('✖')} ${message}`);
}

function info(message) {
  if (!isProduction()) {
    console.error(`${chalk.blue('i')} ${message}`);
  }
}

function fail(err) {
  const message = err && err.message ? err.message : String(err);
  error(`Ошибка: ${message}`);
  if (!isProduction() && err && err.stack) {
    console.error(err.stack);
  }
  process.exitCode = 1;
}

module.exports = { isProduction, success, warn, error, info, fail };
