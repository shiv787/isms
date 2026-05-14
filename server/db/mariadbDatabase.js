'use strict';

let pool = null;

async function init() {
  if (pool) return pool;
  let mysql;
  try { mysql = require('mysql2/promise'); }
  catch (e) {
    console.error('[mariadb] mysql2 driver not installed; run `npm install mysql2`');
    throw e;
  }
  pool = mysql.createPool({
    host: process.env.MARIADB_HOST,
    port: Number(process.env.MARIADB_PORT || 3306),
    user: process.env.MARIADB_USER,
    password: process.env.MARIADB_PASSWORD,
    database: process.env.MARIADB_DATABASE,
    waitForConnections: true,
    connectionLimit: 10
  });
  return pool;
}

function getPool() {
  if (!pool) throw new Error('mariadb not initialised');
  return pool;
}

module.exports = { init, getPool };
