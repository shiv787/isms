'use strict';

const { adminAgent, request } = require('./setup/harness');

describe('orgUnits & entities', () => {
  test('default root entity is seeded', async () => {
    const { app, cookie } = await adminAgent();
    const list = await request(app).get('/entities').set('Cookie', cookie);
    expect(list.body.find((e) => e.id === 'root')).toBeTruthy();
  });

  test('entity tree builds nested children', async () => {
    const { app, cookie } = await adminAgent();
    await request(app).post('/entities').set('Cookie', cookie).send({ id: 'eu', name: 'EU Subsidiary', parent: 'root' });
    await request(app).post('/entities').set('Cookie', cookie).send({ id: 'de', name: 'Germany office', parent: 'eu' });
    const tree = await request(app).get('/entities/tree').set('Cookie', cookie);
    const root = tree.body.find((n) => n.id === 'root');
    const eu = root.children.find((n) => n.id === 'eu');
    expect(eu.children[0].id).toBe('de');
  });
});
