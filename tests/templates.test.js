'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('templates', () => {
  test('creates and retrieves a policy', async () => {
    const { app, cookie } = await adminAgent();
    const create = await request(app).post('/template').set('Cookie', cookie)
      .send({ type: 'policy', title: 'Acceptable Use', body: 'No mining.' });
    expect(create.status).toBe(200);
    expect(create.body.id).toBeTruthy();

    const get = await request(app).get(`/template/policy/${create.body.id}`).set('Cookie', cookie);
    expect(get.status).toBe(200);
    expect(get.body.title).toBe('Acceptable Use');
  });

  test('updates bump version and writes history', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/template').set('Cookie', cookie)
      .send({ type: 'policy', title: 'V1' });
    const id = c.body.id;
    const u = await request(app).put(`/template/policy/${id}`).set('Cookie', cookie).send({ title: 'V2' });
    expect(u.status).toBe(200);
    expect(u.body.version).toBe(2);

    const hist = await request(app).get(`/template/policy/${id}/history`).set('Cookie', cookie);
    expect(hist.body.length).toBe(1);
    expect(hist.body[0].snapshot.title).toBe('V1');
  });

  test('rejects invalid type', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).post('/template').set('Cookie', cookie).send({ type: 'bogus', title: 'x' });
    expect(r.status).toBe(400);
  });

  test('soft-delete moves to trash', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/template').set('Cookie', cookie)
      .send({ type: 'procedure', title: 'P1' });
    await request(app).delete(`/template/procedure/${c.body.id}`).set('Cookie', cookie);
    const trash = await request(app).get('/trash').set('Cookie', cookie);
    expect(trash.body.find((t) => t.id === c.body.id)).toBeTruthy();
  });
});
