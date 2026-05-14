'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const request = require('supertest');

async function freshApp() {
  // Each call gets its own DATA_DIR so collections don't bleed between tests.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isms-spec-'));
  process.env.DATA_DIR = dir;
  process.env.NODE_ENV = 'test';
  process.env.STORAGE_BACKEND = 'json';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-test';
  // Jest has its own module registry — `require.cache` alone won't drop our
  // server modules. `jest.resetModules()` wipes that registry so the next
  // `require` re-evaluates storage.js with the new DATA_DIR.
  if (typeof jest !== 'undefined') jest.resetModules();
  const { app, bootstrap } = require('../../server/index');
  await bootstrap();
  return { app, dir };
}

async function login(app, email = 'admin@test.local', password = 'adminpass') {
  const r = await request(app).post('/login').send({ email, password });
  const cookie = (r.headers['set-cookie'] || []).find((c) => c.startsWith('isms_session=')) || '';
  return cookie.split(';')[0];
}

async function adminAgent() {
  const { app } = await freshApp();
  const c = await login(app);
  return { app, cookie: c };
}

module.exports = { freshApp, login, adminAgent, request };
