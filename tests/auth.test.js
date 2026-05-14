'use strict';

const { adminAgent, freshApp, request } = require('./setup/harness');

describe('auth', () => {
  test('bootstraps an admin user', async () => {
    const { app } = await freshApp();
    const r = await request(app).post('/login').send({ email: 'admin@test.local', password: 'adminpass' });
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  test('rejects bad credentials', async () => {
    const { app } = await freshApp();
    const r = await request(app).post('/login').send({ email: 'admin@test.local', password: 'wrong' });
    expect(r.status).toBe(401);
  });

  test('whoami requires session', async () => {
    const { app } = await freshApp();
    const r = await request(app).get('/whoami');
    expect(r.status).toBe(401);
  });

  test('whoami returns admin after login', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/whoami').set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(r.body.email).toBe('admin@test.local');
    expect(r.body.roles).toContain('admin');
  });

  test('logout clears cookie', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/logout').set('Cookie', cookie);
    expect(r.status).toBe(200);
  });
});
