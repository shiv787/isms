'use strict';

const fs = require('fs');
const path = require('path');
const db = require('./db/database');
const { dataPath } = require('./storage');

async function runOnce() {
  await seedEntities();
  await seedFrameworks();
  await seedDefaultLists();
  await seedGuidance();
}

async function seedEntities() {
  const entities = db.collection('entities');
  const existing = await entities.list();
  if (existing.length > 0) return;
  await entities.insert({ id: 'root', name: 'Headquarters', kind: 'organisation', parent: null });
}

async function seedFrameworks() {
  const soa = db.collection('soa');
  const current = await soa.list();
  if (current.length > 0) return;

  const dir = dataPath('frameworks');
  const fallback = path.join(__dirname, '..', 'data', 'frameworks');
  const sourceDir = fs.existsSync(dir) && fs.readdirSync(dir).length > 0 ? dir : fallback;
  if (!fs.existsSync(sourceDir)) return;

  for (const f of fs.readdirSync(sourceDir)) {
    if (!f.endsWith('.json')) continue;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(sourceDir, f), 'utf8'));
      const fw = data.framework || f.replace(/\.json$/, '');
      for (const c of (data.controls || [])) {
        await soa.insert({
          framework: fw,
          ref: c.ref,
          title: c.title,
          description: c.description || '',
          applicable: c.applicable !== false,
          status: c.status || 'planned',
          owner: c.owner || null
        });
      }
    } catch (e) {
      console.warn(`[seed] failed to load framework ${f}:`, e.message);
    }
  }
}

async function seedDefaultLists() {
  const lists = db.collection('customLists');
  const cur = await lists.list();
  if (cur.length > 0) return;
  const defaults = {
    riskCategories: ['Operational', 'Information Security', 'Compliance', 'Financial', 'Reputational'],
    statuses: ['draft', 'review', 'approved', 'retired'],
    impactLevels: ['Low', 'Medium', 'High', 'Critical'],
    likelihoodLevels: ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'],
    assetCriticality: ['Low', 'Medium', 'High', 'Critical'],
    supplierTiers: ['Tier 1', 'Tier 2', 'Tier 3']
  };
  for (const [k, items] of Object.entries(defaults)) {
    await lists.insert({ id: k, items });
  }
}

async function seedGuidance() {
  const g = db.collection('guidance');
  const cur = await g.list();
  if (cur.length > 0) return;
  const seeds = [
    { slug: 'getting-started', title: 'Getting started', body: 'Welcome. Start by creating a top-level entity, then import your first framework under Statement of Applicability.' },
    { slug: 'risk-policy-vs-register', title: 'Risk policy vs. risk register', body: 'A risk policy describes *how* you treat risk; the register holds individual risks.' },
    { slug: 'audit-trail', title: 'Audit trail', body: 'Every create / update / delete is logged. Admins can view and clear the audit log under Admin → Audit log.' },
    { slug: 'roles', title: 'Roles and ranks', body: 'Reader (1) → Editor / Dept-Head (2) → Content owner / Auditor (3) → Admin (4). Higher rank inherits lower-rank capabilities.' }
  ];
  for (const s of seeds) await g.insert(s);
}

module.exports = { runOnce };
