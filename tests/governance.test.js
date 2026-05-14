'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('governance', () => {
  test('summary returns zero counts on empty store', async () => {
    const { app, cookie } = await adminAgent();
    const s = await request(app).get('/governance/summary').set('Cookie', cookie);
    expect(s.body.reviews).toBe(0);
  });

  test('creating reviews, actions, meetings updates counts', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/reviews').set('Cookie', cookie).send({ title: 'Q1 review', dueAt: '2026-03-31' });
    await request(app).post('/actions').set('Cookie', cookie).send({ title: 'Patch hosts' });
    await request(app).post('/meetings').set('Cookie', cookie).send({ title: 'Monthly sync' });
    const s = await request(app).get('/governance/summary').set('Cookie', cookie);
    expect(s.body.reviews).toBe(1);
    expect(s.body.actions).toBe(1);
    expect(s.body.meetings).toBe(1);
  });
});
