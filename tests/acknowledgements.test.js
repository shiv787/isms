'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('acknowledgements', () => {
  test('campaign create and public ack flow', async () => {
    const { app, cookie } = await adminAgent();
    const policy = await request(app).post('/template').set('Cookie', cookie).send({ type: 'policy', title: 'Acceptable Use' });

    const c = await request(app).post('/acknowledgements').set('Cookie', cookie)
      .send({ policyId: policy.body.id, audience: ['alice@test.local', 'bob@test.local'] });
    expect(c.body.audience.length).toBe(2);
    expect(c.body.token).toBeTruthy();

    const pub = await request(app).get(`/ack/${c.body.id}`);
    expect(pub.body.policy.title).toBe('Acceptable Use');

    const sign = await request(app).post(`/ack/${c.body.id}/sign`).send({ email: 'alice@test.local', token: c.body.token });
    expect(sign.body.ok).toBe(true);

    const after = await request(app).get(`/acknowledgements/${c.body.id}`).set('Cookie', cookie);
    expect(after.body.audience.find((a) => a.email === 'alice@test.local').status).toBe('acknowledged');
  });

  test('invalid token rejects signature', async () => {
    const { app, cookie } = await adminAgent();
    const p = await request(app).post('/template').set('Cookie', cookie).send({ type: 'policy', title: 'X' });
    const c = await request(app).post('/acknowledgements').set('Cookie', cookie)
      .send({ policyId: p.body.id, audience: ['x@y.z'] });
    const sign = await request(app).post(`/ack/${c.body.id}/sign`).send({ email: 'x@y.z', token: 'nope' });
    expect(sign.status).toBe(403);
  });
});
