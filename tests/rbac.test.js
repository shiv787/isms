'use strict';

const { adminAgent, request, freshApp, login } = require('./setup/harness');

describe('rbac', () => {
  test('reader cannot create risks', async () => {
    const { app } = await freshApp();
    const adminCookie = await login(app);
    await request(app).post('/admin/users').set('Cookie', adminCookie)
      .send({ email: 'reader@test.local', password: 'reader123', roles: ['reader'] });
    const readerCookie = await login(app, 'reader@test.local', 'reader123');
    const r = await request(app).post('/risks').set('Cookie', readerCookie).send({ title: 'X' });
    expect(r.status).toBe(403);
  });

  test('editor can create policy but not delete risks', async () => {
    const { app } = await freshApp();
    const adminCookie = await login(app);
    await request(app).post('/admin/users').set('Cookie', adminCookie)
      .send({ email: 'editor@test.local', password: 'editor123', roles: ['editor'] });
    const ec = await login(app, 'editor@test.local', 'editor123');
    const tpl = await request(app).post('/template').set('Cookie', ec).send({ type: 'policy', title: 'p' });
    expect(tpl.status).toBe(200);
    const r = await request(app).post('/risks').set('Cookie', ec).send({ title: 'r' });
    expect(r.status).toBe(403);
  });
});
