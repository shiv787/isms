'use strict';

const buildCrud = require('./_crud');
const db = require('../db/database');

module.exports = buildCrud({
  basePath: '/goals',
  collection: 'goals',
  resource: 'goal',
  summary: async (_req, res) => {
    const all = await db.collection('goals').list();
    const byStatus = {};
    for (const g of all) byStatus[g.status || 'open'] = (byStatus[g.status || 'open'] || 0) + 1;
    res.json({ total: all.length, byStatus });
  }
});
