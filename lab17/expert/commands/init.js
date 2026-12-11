const { success, fail } = require('../utils/output');
const { initProject } = require('../services/project');

module.exports = function register(program) {
  program
    .command('init')
    .description('инициализация проекта')
    .option('--name <name>', 'название проекта', 'my-app')
    .option('--type <type>', 'тип проекта', 'cli')
    .action((options) => {
      try {
        const dir = initProject(process.cwd(), options.name, options.type);
        success(`Проект "${options.name}" создан: ${dir}`);
        success('Создан файл конфигурации');
        success('Инициализирован Git-репозиторий');
        console.log('Проект готов к работе!');
      } catch (err) {
        fail(err);
      }
    });
};
