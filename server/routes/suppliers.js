'use strict';

const buildCrud = require('./_crud');
const db = require('../db/database');

module.exports = buildCrud({
  basePath: '/suppliers',
  collection: 'suppliers',
  resource: 'supplier',
  summary: async (_req, res) => {
    const all = await db.collection('suppliers').list();
    const byTier = {};
    for (const s of all) byTier[s.tier || 'Tier 3'] = (byTier[s.tier || 'Tier 3'] || 0) + 1;
    res.json({ total: all.length, byTier });
  }
});
