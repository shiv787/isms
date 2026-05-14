'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('soa', () => {
  test('list works and summary returns coverage', async () => {
    const { app, cookie } = await adminAgent();
    const list = await request(app).get('/soa').set('Cookie', cookie);
    expect(list.status).toBe(200);
    const summary = await request(app).get('/soa/summary').set('Cookie', cookie);
    expect(summary.status).toBe(200);
    expect(Array.isArray(summary.body)).toBe(true);
  });

  test('update flips status', async () => {
    const { app, cookie } = await adminAgent();
    const list = await request(app).get('/soa').set('Cookie', cookie);
    if (list.body.length === 0) return;
    const target = list.body[0];
    const r = await request(app).put(`/soa/${target.id}`).set('Cookie', cookie).send({ status: 'implemented' });
    expect(r.body.status).toBe('implemented');
  });

  test('csv export returns text/csv', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/soa/export').set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/csv/);
  });
});
