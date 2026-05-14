'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = async function globalSetup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isms-test-'));
  process.env.DATA_DIR = dir;
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-test';
  process.env.NODE_ENV = 'test';
  process.env.STORAGE_BACKEND = 'json';
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@test.local';
  process.env.BOOTSTRAP_ADMIN_PASSWORD = 'adminpass';
  global.__TEST_DATA_DIR__ = dir;
};
