'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');

router.get('/calendar', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const out = [];
  const risks = await db.collection('risks').list();
  for (const r of risks) if (r.nextReviewAt) out.push({ kind: 'risk-review', when: r.nextReviewAt, ref: r.id, title: r.title });
  const contracts = await db.collection('contracts').list();
  for (const c of contracts) if (c.expiresAt) out.push({ kind: 'contract-expiry', when: c.expiresAt, ref: c.id, title: c.title });
  const reviews = await db.collection('reviews').list();
  for (const v of reviews) if (v.dueAt) out.push({ kind: 'management-review', when: v.dueAt, ref: v.id, title: v.title });
  const trainings = await db.collection('training').list();
  for (const t of trainings) if (t.dueAt) out.push({ kind: 'training-due', when: t.dueAt, ref: t.id, title: t.title });
  const deletions = await db.collection('deletionLog').list();
  for (const d of deletions) if (d.dueAt) out.push({ kind: 'deletion-due', when: d.dueAt, ref: d.id, title: d.subject });
  out.sort((a, b) => a.when.localeCompare(b.when));
  res.json(out);
});

module.exports = router;
