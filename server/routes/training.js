'use strict';

const buildCrud = require('./_crud');
const db = require('../db/database');

module.exports = buildCrud({
  basePath: '/training',
  collection: 'training',
  resource: 'training',
  summary: async (_req, res) => {
    const all = await db.collection('training').list();
    const completed = all.filter((t) => t.status === 'completed').length;
    res.json({ total: all.length, completed, pending: all.length - completed });
  }
});
