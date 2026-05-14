'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('admin', () => {
  test('dashboard returns counts', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/dashboard').set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(r.body.counts).toBeDefined();
  });

  test('user create / list / delete', async () => {
    const { app, cookie } = await adminAgent();
    const u = await request(app).post('/admin/users').set('Cookie', cookie)
      .send({ email: 'u1@test.local', password: 'pw12345', roles: ['editor'] });
    expect(u.body.passwordHash).toBeUndefined();
    const list = await request(app).get('/admin/users').set('Cookie', cookie);
    expect(list.body.find((x) => x.email === 'u1@test.local')).toBeTruthy();
    await request(app).delete(`/admin/users/${u.body.id}`).set('Cookie', cookie);
    const list2 = await request(app).get('/admin/users').set('Cookie', cookie);
    expect(list2.body.find((x) => x.email === 'u1@test.local')).toBeFalsy();
  });

  test('audit log is queryable and clearable', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/risks').set('Cookie', cookie).send({ title: 'audit me' });
    const log = await request(app).get('/admin/audit-log').set('Cookie', cookie);
    expect(log.body.length).toBeGreaterThan(0);
    const c = await request(app).delete('/admin/audit-log').set('Cookie', cookie);
    expect(c.body.ok).toBe(true);
  });

  test('full export includes seeded collections', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/admin/export').set('Cookie', cookie);
    expect(r.body.templates).toBeDefined();
    expect(r.body.entities).toBeDefined();
  });
});
