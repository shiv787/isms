'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('gdpr', () => {
  test('VVT records and CSV export', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/gdpr/vvt').set('Cookie', cookie).send({
      processName: 'Payroll', purpose: 'Salary payment',
      dataCategories: ['name', 'bank account'], retention: '10 years', legalBasis: 'Contract'
    });
    const csv = await request(app).get('/gdpr/vvt/export').set('Cookie', cookie);
    expect(csv.status).toBe(200);
    expect(csv.text).toMatch(/processName/);
    expect(csv.text).toMatch(/Payroll/);
  });

  test('incident detectedAt drives 72h breach timer', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/gdpr/incidents').set('Cookie', cookie).send({ subject: 'Lost laptop' });
    const dash = await request(app).get('/gdpr/dashboard').set('Cookie', cookie);
    expect(dash.body.incidents).toBe(1);
    expect(dash.body.breachTimer.length).toBe(1);
    expect(dash.body.breachTimer[0].hoursRemaining).toBeGreaterThan(0);
    expect(dash.body.breachTimer[0].hoursRemaining).toBeLessThanOrEqual(72);
  });

  test('deletion log due endpoint filters by date', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/gdpr/deletion-log').set('Cookie', cookie).send({ subject: 'old logs', dueAt: '2020-01-01' });
    await request(app).post('/gdpr/deletion-log').set('Cookie', cookie).send({ subject: 'future logs', dueAt: '2099-01-01' });
    const due = await request(app).get('/gdpr/deletion-log/due').set('Cookie', cookie);
    expect(due.body.length).toBe(1);
    expect(due.body[0].subject).toBe('old logs');
  });
});
