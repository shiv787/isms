'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');

router.get('/trash', auth.requireAuth, auth.authorizeAuditor, async (_req, res) => {
  const all = await db.collection('trash').list();
  all.sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
  res.json(all);
});

module.exports = router;
