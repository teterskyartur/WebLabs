const fs = require('fs').promises;
const path = require('path');

const ROOT = path.join(process.cwd(), 'project_19');

async function makeDir(dir, desc) {
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'info.txt'), desc + '\n', 'utf8');
}

async function tree(dir, prefix = '') {
  const items = await fs.readdir(dir, { withFileTypes: true });
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const last = i === items.length - 1;
    console.log(prefix + (last ? '\\-- ' : '|-- ') + item.name);
    if (item.isDirectory()) {
      await tree(path.join(dir, item.name), prefix + (last ? '    ' : '|   '));
    }
  }
}

async function main() {
  try {
    await makeDir(path.join(ROOT, 'src', 'modules'), 'Папка модулей');
    await makeDir(path.join(ROOT, 'src', 'components'), 'Папка компонентов');
    await makeDir(path.join(ROOT, 'src', 'utils'), 'Папка утилит');
    await makeDir(path.join(ROOT, 'data', 'input'), 'Входные данные');
    await makeDir(path.join(ROOT, 'data', 'output'), 'Выходные данные');
    await makeDir(path.join(ROOT, 'temp'), 'Временные файлы');

    await makeDir(path.join(ROOT, 'src', 'components', '1'), 'Компонент 1');
    await makeDir(path.join(ROOT, 'src', 'components', '2'), 'Компонент 2');
    await makeDir(path.join(ROOT, 'src', 'components', '3'), 'Компонент 3');

    console.log('=== Исходная структура ===');
    console.log('project_19');
    await tree(ROOT);

    await fs.rename(path.join(ROOT, 'temp'), path.join(ROOT, 'data', 'temp'));
    await fs.rename(path.join(ROOT, 'data', 'output'), path.join(ROOT, 'data', 'results'));
    await fs.rm(path.join(ROOT, 'data', 'temp'), { recursive: true, force: true });

    console.log('\n=== Обновлённая структура ===');
    console.log('project_19');
    await tree(ROOT);
  } catch (err) {
    console.error('Ошибка:', err.message);
  }
}

main();
