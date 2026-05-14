'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('findings', () => {
  test('lifecycle: open -> in-progress -> closed', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/findings').set('Cookie', cookie).send({ title: 'Open port 23' });
    expect(c.body.status).toBe('open');
    const u1 = await request(app).put(`/findings/${c.body.id}`).set('Cookie', cookie).send({ status: 'in-progress' });
    expect(u1.body.status).toBe('in-progress');
    const u2 = await request(app).put(`/findings/${c.body.id}`).set('Cookie', cookie).send({ status: 'closed' });
    expect(u2.body.status).toBe('closed');
  });

  test('rejects invalid status', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/findings').set('Cookie', cookie).send({ title: 'X' });
    const r = await request(app).put(`/findings/${c.body.id}`).set('Cookie', cookie).send({ status: 'frobnicated' });
    expect(r.status).toBe(400);
  });

  test('actions append to finding', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/findings').set('Cookie', cookie).send({ title: 'X' });
    const r = await request(app).post(`/findings/${c.body.id}/actions`).set('Cookie', cookie).send({ action: 'Disable port' });
    expect(r.body.actions.length).toBe(1);
    expect(r.body.actions[0].id).toBeTruthy();
  });
});
