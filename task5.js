const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const archiver = require('archiver');

const SRC = path.join(process.cwd(), 'source_19');
const DST = path.join(process.cwd(), 'backup_19');
const CHUNK = 512 * 1024;

const rootFiles = [
  { name: 'note1.txt', ext: '.txt', size: 200 },
  { name: 'note2.txt', ext: '.txt', size: 500 },
  { name: 'script1.js', ext: '.js', size: 800 },
  { name: 'script2.js', ext: '.js', size: 1200 },
  { name: 'config1.json', ext: '.json', size: 400 },
  { name: 'config2.json', ext: '.json', size: 600 },
  { name: 'photo1.jpg', ext: '.jpg', size: 3000 },
  { name: 'photo2.jpg', ext: '.jpg', size: 5000 },
  { name: 'image1.png', ext: '.png', size: 4000 },
  { name: 'image2.png', ext: '.png', size: 7000 },
  { name: 'anim1.gif', ext: '.gif', size: 2500 },
  { name: 'anim2.gif', ext: '.gif', size: 3500 },
  { name: 'readme.txt', ext: '.txt', size: 900 },
  { name: 'index.js', ext: '.js', size: 1500 },
  { name: 'data1.json', ext: '.json', size: 1100 },
  { name: 'pic3.jpg', ext: '.jpg', size: 6000 },
  { name: 'pic4.png', ext: '.png', size: 2000 },
  { name: 'big1.txt', ext: '.txt', size: 1500000 },
  { name: 'big2.js', ext: '.js', size: 1200000 },
  { name: 'small.txt', ext: '.txt', size: 100 }
];

const subFiles = [
  { sub: 'docs', name: 'guide.txt', size: 700 },
  { sub: 'docs', name: 'notes.md', size: 300 },
  { sub: 'images', name: 'logo.png', size: 4500 },
  { sub: 'images', name: 'banner.jpg', size: 5500 },
  { sub: 'code', name: 'app.js', size: 1300 },
  { sub: 'code', name: 'util.js', size: 900 }
];

function makeContent(size) {
  const text = 'Line of data for lab work number 19.\n';
  let content = '';
  while (content.length < size) content += text;
  return content.slice(0, size);
}

async function createSource() {
  await fsp.rm(SRC, { recursive: true, force: true });
  await fsp.mkdir(SRC, { recursive: true });

  const manifest = { variant: 19, files: [] };
  for (const f of rootFiles) {
    await fsp.writeFile(path.join(SRC, f.name), makeContent(f.size), 'utf8');
    manifest.files.push({ path: f.name, ext: f.ext, size: f.size });
  }
  for (const f of subFiles) {
    const dir = path.join(SRC, f.sub);
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(path.join(dir, f.name), makeContent(f.size), 'utf8');
    manifest.files.push({ path: `${f.sub}/${f.name}`, ext: path.extname(f.name), size: f.size });
  }
  await fsp.writeFile(path.join(SRC, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('Создан source_19 (20 файлов + 3 подпапки + manifest.json)');
}

async function walk(dir, base = dir) {
  const res = [];
  const items = await fsp.readdir(dir, { withFileTypes: true });
  for (const item of items) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      res.push(...(await walk(full, base)));
    } else {
      const stat = await fsp.stat(full);
      res.push({ rel: path.relative(base, full), size: stat.size });
    }
  }
  return res;
}

function streamCopy(srcFile, dstFile) {
  return new Promise((resolve, reject) => {
    const r = fs.createReadStream(srcFile);
    const w = fs.createWriteStream(dstFile);
    r.on('error', reject);
    w.on('error', reject);
    w.on('finish', resolve);
    r.pipe(w);
  });
}

async function splitCopy(srcFile, dstFile) {
  const stream = fs.createReadStream(srcFile, { highWaterMark: CHUNK });
  let part = 1;
  for await (const chunk of stream) {
    const name = `${dstFile}.part${String(part).padStart(3, '0')}`;
    await fsp.writeFile(name, chunk);
    part++;
  }
  return part - 1;
}

async function copyAll() {
  await fsp.rm(DST, { recursive: true, force: true });
  await fsp.mkdir(DST, { recursive: true });

  const list = await walk(SRC);
  let done = 0;
  for (const f of list) {
    const srcFile = path.join(SRC, f.rel);
    const dstFile = path.join(DST, f.rel);
    await fsp.mkdir(path.dirname(dstFile), { recursive: true });

    const ext = path.extname(f.rel).toLowerCase();
    let method;
    if (f.size > 1024 * 1024) {
      const parts = await splitCopy(srcFile, dstFile);
      method = `чанки x${parts}`;
    } else if (['.jpg', '.png', '.gif'].includes(ext)) {
      await fsp.copyFile(srcFile, dstFile);
      method = 'copyFile';
    } else {
      await streamCopy(srcFile, dstFile);
      method = 'поток';
    }

    done++;
    console.log(`  [${method}] ${f.rel} (${done}/${list.length})`);
  }
}

function logicalKey(rel) {
  return rel.replace(/\.part\d+$/, '');
}

function buildMap(list) {
  const map = {};
  for (const f of list) {
    const key = logicalKey(f.rel);
    map[key] = (map[key] || 0) + f.size;
  }
  return map;
}

async function sync() {
  const srcMap = buildMap(await walk(SRC));
  const dstMap = buildMap(await walk(DST));

  const added = [];
  const removed = [];
  const changed = [];

  for (const key of Object.keys(dstMap)) {
    if (!(key in srcMap)) added.push(key);
  }
  for (const key of Object.keys(srcMap)) {
    if (!(key in dstMap)) {
      removed.push(key);
    } else if (srcMap[key] !== dstMap[key]) {
      changed.push(key);
    }
  }

  const lines = [
    'Синхронизация source_19 и backup_19',
    '',
    'Добавленные (только в backup): ' + (added.join(', ') || 'нет'),
    'Удалённые (только в source): ' + (removed.join(', ') || 'нет'),
    'Изменённые: ' + (changed.join(', ') || 'нет')
  ];

  await fsp.writeFile(path.join(process.cwd(), 'sync_report_19.txt'), lines.join('\n') + '\n', 'utf8');
  console.log('Синхронизация завершена, отчёт: sync_report_19.txt');
}

function zip() {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(path.join(process.cwd(), 'backup_19.zip'));
    const archive = archiver('zip', { zlib: { level: 9 } });
    output.on('close', () => resolve(archive.pointer()));
    archive.on('error', reject);
    archive.pipe(output);
    archive.directory(DST, 'backup_19');
    archive.finalize();
  });
}

async function main() {
  try {
    await createSource();

    console.log('\nКопирование source_19 -> backup_19:');
    await copyAll();

    console.log('\nСинхронизация:');
    await sync();

    const size = await zip();
    console.log(`Архив создан: backup_19.zip (${(size / 1024).toFixed(2)} КБ)`);
  } catch (err) {
    console.error('Ошибка:', err.message);
  }
}

main();
