const FileManager = require('./fileOperations');

const fm = new FileManager('./test-data');

console.log('=== ТЕСТИРОВАНИЕ КОЛБЭКОВ ===\n');

console.log('1. Создание файла...');
fm.createFile('test1.txt', 'Привет, мир!', (err, filePath) => {
  if (err) return console.error('  Ошибка создания:', err.message);
  console.log(`  Файл создан: ${filePath}`);

  console.log('\n2. Чтение файла...');
  fm.readFile('test1.txt', (err, content) => {
    if (err) return console.error('  Ошибка чтения:', err.message);
    console.log(`  Содержимое: "${content}"`);

    console.log('\n3. Получение статистики...');
    fm.getFileStats('test1.txt', (err, stats) => {
      if (err) return console.error('  Ошибка статистики:', err.message);
      console.log('  Статистика:');
      console.log(`     Размер: ${stats.size} байт`);
      console.log(`     Создан: ${stats.created}`);
      console.log(`     Изменён: ${stats.modified}`);

      console.log('\n4. Создание второго файла...');
      fm.createFile('test2.txt', 'Второй файл для демонстрации', (err, p2) => {
        if (err) return console.error('  Ошибка создания второго файла:', err.message);
        console.log(`  Второй файл создан: ${p2}`);

        console.log('\n5. Список файлов...');
        fm.listFiles((err, files) => {
          if (err) return console.error('  Ошибка получения списка:', err.message);
          files.forEach((f) => console.log(`     - ${f}`));

          console.log('\n6. Очистка...');
          fm.deleteFile('test1.txt', (err) => {
            if (err) return console.error('  Ошибка удаления test1.txt:', err.message);
            console.log('  test1.txt удалён');

            fm.deleteFile('test2.txt', (err) => {
              if (err) return console.error('  Ошибка удаления test2.txt:', err.message);
              console.log('  test2.txt удалён');
              console.log('\nВсе операции завершены!');
              console.log('Обратите внимание на глубину вложенности колбэков!');
            });
          });
        });
      });
    });
  });
});
