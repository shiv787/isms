'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '..', 'data');
const BACKEND = (process.env.STORAGE_BACKEND || 'json').toLowerCase();

function dataPath(...p) { return path.join(DATA_DIR, ...p); }

async function init() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(dataPath('uploads'), { recursive: true });
  fs.mkdirSync(dataPath('frameworks'), { recursive: true });
  if (BACKEND === 'sqlite') {
    require('./db/sqliteStore').init(dataPath('isms.sqlite'));
  } else if (BACKEND === 'mariadb') {
    await require('./db/mariadbDatabase').init();
  }
  // JSON backend needs no init beyond directory.
}

module.exports = { init, dataPath, DATA_DIR, BACKEND };
