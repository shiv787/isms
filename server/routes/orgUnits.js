'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const { audit } = require('./_helpers');

router.get('/entities', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await db.collection('entities').list());
});

router.get('/entities/tree', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await db.collection('entities').list();
  const byParent = new Map();
  for (const e of all) {
    const p = e.parent || null;
    if (!byParent.has(p)) byParent.set(p, []);
    byParent.get(p).push(e);
  }
  const build = (p) => (byParent.get(p) || []).map((e) => ({ ...e, children: build(e.id) }));
  res.json(build(null));
});

router.get('/entities/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await db.collection('entities').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.post('/entities', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const r = await db.collection('entities').insert(req.body || {});
  await audit(req, 'create', 'entity', r.id);
  res.json(r);
});

router.put('/entities/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const r = await db.collection('entities').update(req.params.id, req.body || {});
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.delete('/entities/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await db.collection('entities').remove(req.params.id);
  await audit(req, 'delete', 'entity', req.params.id);
  res.json({ ok: true });
});

// Organisational units (depts/teams) — separate from legal entities
router.get('/org-units', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await db.collection('orgUnits').list());
});
router.post('/org-units', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  res.json(await db.collection('orgUnits').insert(req.body || {}));
});
router.put('/org-units/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const r = await db.collection('orgUnits').update(req.params.id, req.body || {});
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});
router.delete('/org-units/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await db.collection('orgUnits').remove(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
