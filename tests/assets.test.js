'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('assets', () => {
  test('create and list', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/assets').set('Cookie', cookie).send({ name: 'Database server', criticality: 'High' });
    const list = await request(app).get('/assets').set('Cookie', cookie);
    expect(list.body.length).toBe(1);
  });

  test('summary groups by criticality', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/assets').set('Cookie', cookie).send({ name: 'A', criticality: 'High' });
    await request(app).post('/assets').set('Cookie', cookie).send({ name: 'B', criticality: 'Low' });
    const s = await request(app).get('/assets/summary').set('Cookie', cookie);
    expect(s.body.total).toBe(2);
    expect(s.body.byCriticality.High).toBe(1);
  });
});
