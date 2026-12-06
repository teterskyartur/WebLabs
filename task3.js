const fs = require('fs').promises;
const path = require('path');

const VARIANT = 19;

async function scan(dir, files, dirs) {
  const items = await fs.readdir(dir, { withFileTypes: true });
  for (const item of items) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      if (item.name === 'node_modules') continue;
      dirs.push(full);
      await scan(full, files, dirs);
    } else {
      const stat = await fs.stat(full);
      files.push({ full, name: item.name, size: stat.size });
    }
  }
}

function formatSize(n) {
  return `${n} Б / ${(n / 1024).toFixed(2)} КБ / ${(n / 1024 / 1024).toFixed(2)} МБ`;
}

async function main() {
  try {
    const start = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
    const files = [];
    const dirs = [];
    await scan(start, files, dirs);

    const totalSize = files.reduce((sum, f) => sum + f.size, 0);

    const byExt = {};
    for (const f of files) {
      const ext = path.extname(f.name).toLowerCase() || 'без расширения';
      byExt[ext] = (byExt[ext] || 0) + 1;
    }

    const sorted = [...files].sort((a, b) => b.size - a.size);
    const top5Largest = sorted.slice(0, 5);
    const top5Smallest = sorted.slice(-5).reverse();

    const withVariant = files.filter(f => f.name.includes(String(VARIANT)));

    console.log(`Каталог: ${start}`);
    console.log(`Файлов: ${files.length}`);
    console.log(`Папок: ${dirs.length}`);
    console.log(`Общий размер: ${formatSize(totalSize)}`);

    console.log('\nФайлы по расширениям:');
    for (const [ext, count] of Object.entries(byExt)) {
      console.log(`  ${ext}: ${count}`);
    }

    console.log('\nТоп-5 самых больших:');
    top5Largest.forEach(f => console.log(`  ${f.name} - ${f.size} Б`));

    console.log('\nТоп-5 самых маленьких:');
    top5Smallest.forEach(f => console.log(`  ${f.name} - ${f.size} Б`));

    console.log(`\nФайлы с номером варианта (${VARIANT}) в имени:`);
    if (withVariant.length) {
      withVariant.forEach(f => console.log(`  ${f.full}`));
    } else {
      console.log('  не найдено');
    }

    const report = {
      directory: start,
      filesCount: files.length,
      dirsCount: dirs.length,
      totalSizeBytes: totalSize,
      byExtension: byExt,
      top5Largest: top5Largest.map(f => ({ name: f.name, size: f.size })),
      top5Smallest: top5Smallest.map(f => ({ name: f.name, size: f.size })),
      filesWithVariant: withVariant.map(f => f.full)
    };

    await fs.writeFile(
      path.join(process.cwd(), 'report_19.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );
    console.log('\nОтчёт сохранён: report_19.json');
  } catch (err) {
    console.error('Ошибка:', err.message);
  }
}

main();
