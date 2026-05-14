'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const reports = require('../reports');

router.get('/reports/compliance', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.compliance()));
router.get('/reports/framework', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.framework()));
router.get('/reports/gap', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.gap()));
router.get('/reports/templates', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.templatesReport()));
router.get('/reports/audit', auth.requireAuth, auth.authorizeAuditor, async (_req, res) => res.json(await reports.auditReport()));
router.get('/reports/reviews', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.reviewsReport()));
router.get('/reports/matrix', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await reports.matrix()));

router.get('/reports/export/csv', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const which = req.query.report || 'compliance';
  let rows;
  switch (which) {
    case 'gap': rows = await reports.gap(); break;
    case 'framework': rows = await reports.framework(); break;
    default: rows = [await reports.compliance()];
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${which}.csv"`);
  res.send(reports.toCSV(rows));
});

module.exports = router;
