const { success } = require('../utils/output');
const { runTests } = require('../services/project');

module.exports = function register(program) {
  program
    .command('test')
    .description('запуск тестов')
    .action(() => {
      const result = runTests();
      success(`Пройдено: ${result.passed}/${result.total} тестов`);
      success(`Покрытие: ${result.coverage}%`);
    });
};
