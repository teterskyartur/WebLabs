const fs = require('fs').promises;
const path = require('path');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

async function main() {
  try {
    const file = path.join(process.cwd(), 'student_19.txt');

    const books = [
      'Мастер и Маргарита',
      'Преступление и наказание',
      '1984',
      'Игра престолов',
      'Три товарища'
    ];

    const lines = [
      `ФИО: ${FIO}`,
      `Группа: ${GROUP}`,
      `Вариант: ${VARIANT}`,
      `Дата и время: ${new Date().toLocaleString('ru-RU')}`,
      'Любимые книги/фильмы:',
      ...books
    ];

    await fs.writeFile(file, lines.join('\n') + '\n', 'utf8');

    const content = await fs.readFile(file, 'utf8');
    const count = content.trimEnd().split('\n').length;
    await fs.appendFile(file, `Количество записей: ${count}\n`, 'utf8');

    const finalText = await fs.readFile(file, 'utf8');
    console.log('=== Содержимое файла student_19.txt ===');
    finalText.trimEnd().split('\n').forEach((line, i) => {
      console.log(`${i + 1}. ${line}`);
    });
  } catch (err) {
    console.error('Ошибка:', err.message);
  }
}

main();
