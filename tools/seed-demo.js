'use strict';
// Optional demo-seeder. Pre-populates a fresh database with a few example
// records so screenshots and walkthroughs look populated.
//
//   node tools/seed-demo.js

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

(async () => {
  const storage = require('../server/storage');
  const auth = require('../server/auth');
  const db = require('../server/db/database');
  await storage.init();
  await auth.bootstrap();

  await db.collection('risks').insert({ title: 'Phishing of finance team', impact: 'High', likelihood: 'Likely', score: 12, status: 'open', owner: 'admin@example.com' });
  await db.collection('risks').insert({ title: 'Backup integrity', impact: 'Medium', likelihood: 'Possible', score: 6, status: 'open', owner: 'admin@example.com' });

  await db.collection('templates').insert({ type: 'policy', title: 'Acceptable Use Policy', body: 'Employees must not...', status: 'approved', version: 3, owner: 'admin@example.com', entity: 'root' });
  await db.collection('assets').insert({ name: 'Primary CRM database', kind: 'data', criticality: 'High', owner: 'admin@example.com' });
  await db.collection('suppliers').insert({ name: 'Acme Cloud Ltd', tier: 'Tier 1', contact: 'security@acme.example', status: 'active' });
  await db.collection('contracts').insert({ title: 'Acme Cloud MSA', party: 'Acme Cloud Ltd', expiresAt: '2026-12-31', owner: 'admin@example.com' });

  console.log('Demo data seeded.');
})().catch((e) => { console.error(e); process.exit(1); });
