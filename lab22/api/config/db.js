// Создание пула соединений MySQL.
'use strict';

const mysql = require('mysql2/promise');
const config = require('./index');

const POOL_LIMIT = 10;

function createPool() {
  return mysql.createPool({
    ...config.DB,
    waitForConnections: true,
    connectionLimit: POOL_LIMIT,
    queueLimit: 0,
    decimalNumbers: true, // DECIMAL из БД возвращаем как число
    multipleStatements: false,
  });
}

module.exports = { createPool, POOL_LIMIT };
