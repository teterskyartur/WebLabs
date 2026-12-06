const FileManager = require('./fileOperationsMixed');

const fm = new FileManager('./test-data-mixed');

async function test() {
  console.log('=== ТЕСТИРОВАНИЕ СМЕШАННОГО ПОДХОДА ===\n');

  console.log('1. Создание файла (промис)...');
  const filePath = await fm.createFile('mixed1.txt', 'Гибридный модуль');
  console.log(`  Файл создан: ${filePath}`);

  console.log('\n2. Чтение файла (колбэк)...');
  await new Promise((resolve) => {
    fm.readFile('mixed1.txt', (err, content) => {
      if (err) console.error('  Ошибка:', err.message);
      else console.log(`  Содержимое: "${content}"`);
      resolve();
    });
  });

  console.log('\n3. Список файлов (промис)...');
  const files = await fm.listFiles();
  files.forEach((f) => console.log(`     - ${f}`));

  console.log('\n4. Обработка ошибки (чтение несуществующего файла)...');
  try {
    await fm.readFile('no-such-file.txt');
  } catch (err) {
    console.log('  Ошибка перехвачена через промис:', err.code);
  }
  fm.readFile('no-such-file.txt', (err) => {
    console.log('  Ошибка перехвачена через колбэк:', err.code);
  });

  console.log('\n5. Очистка...');
  await fm.deleteFile('mixed1.txt');
  console.log('  mixed1.txt удалён');

  console.log('\nВсе операции завершены!');
}

test();
