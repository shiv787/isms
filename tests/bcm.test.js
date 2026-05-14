'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('bcm', () => {
  test('BIA / plans / exercises CRUD', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/bcm/bia').set('Cookie', cookie).send({ process: 'Payroll', rto: 4 });
    await request(app).post('/bcm/plans').set('Cookie', cookie).send({ title: 'Payroll BCP' });
    await request(app).post('/bcm/exercises').set('Cookie', cookie).send({ title: 'Annual tabletop', date: '2026-04-01' });
    const s = await request(app).get('/bcm/summary').set('Cookie', cookie);
    expect(s.body.bia).toBe(1);
    expect(s.body.plans).toBe(1);
    expect(s.body.exercises).toBe(1);
  });
});
