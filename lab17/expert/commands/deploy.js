const readline = require('readline');
const { success, warn } = require('../utils/output');
const { deployProject } = require('../services/project');

function confirm(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(/^y(es)?$/i.test(answer.trim()));
    });
  });
}

module.exports = function register(program) {
  program
    .command('deploy')
    .description('развёртывание проекта')
    .option('--env <env>', 'окружение', 'development')
    .option('--force', 'развернуть без подтверждения')
    .action(async (options) => {
      if (options.env === 'production' && !options.force) {
        warn('Вы собираетесь развернуть проект в production!');
        const agreed = await confirm('Продолжить? (y/N) ');
        if (!agreed) {
          console.log('Развёртывание отменено');
          return;
        }
      }
      const result = deployProject(options.env);
      success('Развёрнуто успешно');
      console.log(`URL: ${result.url}`);
    });
};
