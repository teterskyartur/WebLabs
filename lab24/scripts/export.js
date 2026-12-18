#!/usr/bin/env node
'use strict';

// Экспорт данных: node lab24/scripts/export.js [csv|json] [файл]

const fs = require('fs');
const path = require('path');
const db = require('../src/db');
const userService = require('../src/services/userService');

async function main() {
  const format = (process.argv[2] || 'csv').toLowerCase();
  const outFile = process.argv[3] || path.join(__dirname, '..', 'export', `users.${format === 'json' ? 'json' : 'csv'}`);

  await db.connect();
  await db.ensureSchema();

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  let content;
  if (format === 'json') {
    const { data } = await userService.list({ page: 1, limit: 100 });
    content = JSON.stringify(data, null, 2);
  } else {
    content = await userService.exportCsv();
  }
  fs.writeFileSync(outFile, content, 'utf8');
  console.log(`[INFO] Экспортировано в ${outFile}`);

  await db.close();
}

main().catch((err) => {
  console.error(`[ERROR] Ошибка экспорта: ${err.message || err}`);
  process.exitCode = 1;
});
