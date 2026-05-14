'use strict';

const buildCrud = require('./_crud');
const db = require('../db/database');

module.exports = buildCrud({
  basePath: '/assets',
  collection: 'assets',
  resource: 'asset',
  summary: async (_req, res) => {
    const all = await db.collection('assets').list();
    const byCriticality = {};
    for (const a of all) byCriticality[a.criticality || 'Low'] = (byCriticality[a.criticality || 'Low'] || 0) + 1;
    res.json({ total: all.length, byCriticality });
  }
});
