'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('goals', () => {
  test('CRUD round-trip', async () => {
    const { app, cookie } = await adminAgent();
    const c = await request(app).post('/goals').set('Cookie', cookie).send({ title: 'Reduce MTTR', status: 'open' });
    expect(c.status).toBe(200);
    const id = c.body.id;

    const list = await request(app).get('/goals').set('Cookie', cookie);
    expect(list.body.find((g) => g.id === id)).toBeTruthy();

    const u = await request(app).put(`/goals/${id}`).set('Cookie', cookie).send({ status: 'in-progress' });
    expect(u.body.status).toBe('in-progress');

    const s = await request(app).get('/goals/summary').set('Cookie', cookie);
    expect(s.body.total).toBe(1);
  });
});
