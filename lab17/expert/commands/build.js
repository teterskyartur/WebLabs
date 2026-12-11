const { success, fail } = require('../utils/output');
const { buildProject } = require('../services/project');

module.exports = function register(program) {
  program
    .command('build')
    .description('сборка проекта')
    .option('--config <path>', 'путь к файлу конфигурации')
    .option('--dry-run', 'показать что будет сделано без выполнения')
    .action((options) => {
      try {
        if (options.dryRun) {
          console.log('Сборка не выполнена (режим проверки)');
          return;
        }
        const result = buildProject(process.cwd(), options.config);
        success(`Сборка завершена за ${result.time}`);
        console.log(`Результат: ${result.output}`);
      } catch (err) {
        fail(err);
      }
    });
};
