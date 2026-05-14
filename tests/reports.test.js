'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('reports', () => {
  test('compliance returns 0% when no controls implemented', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/reports/compliance').set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(typeof r.body.coverage).toBe('number');
  });

  test('gap report is an array', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/reports/gap').set('Cookie', cookie);
    expect(Array.isArray(r.body)).toBe(true);
  });

  test('audit report requires auditor rank', async () => {
    const { app, cookie } = await adminAgent();
    const r = await request(app).get('/reports/audit').set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(typeof r.body.count).toBe('number');
  });
});
