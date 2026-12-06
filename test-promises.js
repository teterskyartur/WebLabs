const FileManager = require('./fileOperationsPromises');

const fm = new FileManager('./test-data-promises');

async function test() {
  console.log('=== ТЕСТИРОВАНИЕ ПРОМИСОВ ===\n');
  try {
    console.log('1. Создание файла...');
    const filePath = await fm.createFile('test1.txt', 'Привет из промисов!');
    console.log(`  Файл создан: ${filePath}`);

    console.log('\n2. Чтение файла...');
    const content = await fm.readFile('test1.txt');
    console.log(`  Содержимое: "${content}"`);

    console.log('\n3. Получение статистики...');
    const stats = await fm.getFileStats('test1.txt');
    console.log('  Статистика:');
    console.log(`     Размер: ${stats.size} байт`);
    console.log(`     Создан: ${stats.created}`);
    console.log(`     Изменён: ${stats.modified}`);

    console.log('\n4. Создание нескольких файлов параллельно...');
    const paths = await fm.createMultipleFiles([
      { filename: 'test2.txt', content: 'Второй файл' },
      { filename: 'test3.txt', content: 'Третий файл' },
      { filename: 'test4.txt', content: 'Четвёртый файл' }
    ]);
    console.log(`  Создано файлов: ${paths.length}`);
    paths.forEach((p) => console.log(`     - ${p}`));

    console.log('\n5. Список файлов...');
    const fileList = await fm.listFiles();
    console.log(`  Найдено файлов: ${fileList.length}`);
    fileList.forEach((f) => console.log(`     - ${f}`));

    console.log('\n6. Чтение нескольких файлов параллельно...');
    const contents = await fm.readMultipleFiles(fileList);
    Object.entries(contents).forEach(([name, text]) => {
      console.log(`     - ${name}: "${text}"`);
    });

    console.log('\n7. Очистка...');
    for (const file of fileList) {
      await fm.deleteFile(file);
      console.log(`  ${file} удалён`);
    }

    console.log('\nВсе операции завершены!');
  } catch (error) {
    console.error('\nОшибка:', error.message);
  }
}

test();
