'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const { audit } = require('./_helpers');

const STATES = ['open', 'in-progress', 'closed'];

router.get('/findings', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await db.collection('findings').list());
});

router.get('/findings/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await db.collection('findings').list();
  const byStatus = Object.fromEntries(STATES.map((s) => [s, 0]));
  for (const f of all) byStatus[f.status || 'open'] = (byStatus[f.status || 'open'] || 0) + 1;
  res.json({ total: all.length, byStatus });
});

router.get('/findings/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await db.collection('findings').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.post('/findings', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const r = await db.collection('findings').insert({
    status: 'open',
    owner: req.user.email,
    actions: [],
    ...(req.body || {})
  });
  await audit(req, 'create', 'finding', r.id);
  res.json(r);
});

router.put('/findings/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await db.collection('findings').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  if (req.body && req.body.status && !STATES.includes(req.body.status)) {
    return res.status(400).json({ error: 'invalid_status' });
  }
  const next = await db.collection('findings').update(cur.id, req.body || {});
  await audit(req, 'update', 'finding', cur.id);
  res.json(next);
});

router.post('/findings/:id/actions', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await db.collection('findings').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const action = { id: require('crypto').randomBytes(4).toString('hex'), ...(req.body || {}), createdAt: new Date().toISOString() };
  const actions = [...(cur.actions || []), action];
  res.json(await db.collection('findings').update(cur.id, { actions }));
});

router.delete('/findings/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await db.collection('findings').remove(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
