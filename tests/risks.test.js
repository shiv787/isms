'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('risks', () => {
  test('creates a risk and scores it', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).post('/risks').set('Cookie', cookie)
      .send({ title: 'Insider threat', impact: 'High', likelihood: 'Possible' });
    expect(r.status).toBe(200);
    expect(r.body.score).toBe(3 * 3);
  });

  test('treatment plan add/update/remove', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).post('/risks').set('Cookie', cookie).send({ title: 'X' });
    const id = r.body.id;

    const add = await request(app).post(`/risks/${id}/treatments`).set('Cookie', cookie)
      .send({ action: 'Implement MFA', owner: 'sec@test.local' });
    const tpId = add.body.treatments[0].tpId;
    expect(tpId).toBeTruthy();

    const upd = await request(app).put(`/risks/${id}/treatments/${tpId}`).set('Cookie', cookie)
      .send({ status: 'done' });
    expect(upd.body.treatments[0].status).toBe('done');

    const del = await request(app).delete(`/risks/${id}/treatments/${tpId}`).set('Cookie', cookie);
    expect(del.body.treatments.length).toBe(0);
  });

  test('approval flips status', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).post('/risks').set('Cookie', cookie).send({ title: 'X' });
    const a = await request(app).post(`/risks/${r.body.id}/approve`).set('Cookie', cookie);
    expect(a.body.status).toBe('approved');
    expect(a.body.approvedBy).toBe('admin@test.local');
  });

  test('summary reports counts', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/risks').set('Cookie', cookie).send({ title: 'A', impact: 'Critical', likelihood: 'Almost certain' });
    await request(app).post('/risks').set('Cookie', cookie).send({ title: 'B' });
    const s = await request(app).get('/risks/summary').set('Cookie', cookie);
    expect(s.body.total).toBe(2);
    expect(s.body.top[0].score).toBeGreaterThanOrEqual(s.body.top[s.body.top.length - 1].score);
  });
});
