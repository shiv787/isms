'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const { audit, ownerOrAuditor } = require('./_helpers');

const risks = () => db.collection('risks');
const trash = () => db.collection('trash');

function score(impact, likelihood) {
  const map = { Low: 1, Medium: 2, High: 3, Critical: 4, Rare: 1, Unlikely: 2, Possible: 3, Likely: 4, 'Almost certain': 5 };
  return (map[impact] || 0) * (map[likelihood] || 0);
}

router.get('/risks/calendar', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await risks().list();
  res.json(all.filter((r) => r.nextReviewAt).map((r) => ({ id: r.id, title: r.title, when: r.nextReviewAt, kind: 'risk-review' })));
});

router.get('/risks/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await risks().list();
  const byStatus = {};
  for (const r of all) byStatus[r.status || 'open'] = (byStatus[r.status || 'open'] || 0) + 1;
  const top = [...all].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
  res.json({ total: all.length, byStatus, top });
});

router.get('/risks/review-pending', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const today = new Date();
  const all = await risks().list();
  res.json(all.filter((r) => r.nextReviewAt && new Date(r.nextReviewAt) <= today));
});

router.get('/risks', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await risks().list());
});

router.get('/risks/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await risks().get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.post('/risks', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ error: 'title_required' });
  const r = await risks().insert({
    title: b.title,
    owner: b.owner || req.user.email,
    category: b.category || 'Operational',
    status: b.status || 'open',
    entity: b.entity || req.user.entity || 'root',
    impact: b.impact || 'Medium',
    likelihood: b.likelihood || 'Possible',
    score: score(b.impact, b.likelihood),
    description: b.description || '',
    treatments: [],
    nextReviewAt: b.nextReviewAt || null
  });
  await audit(req, 'create', 'risk', r.id);
  res.json(r);
});

router.put('/risks/:id', auth.requireAuth,
  ownerOrAuditor(async (req) => {
    const r = await risks().get(req.params.id);
    return r && r.owner;
  }),
  async (req, res) => {
    const cur = await risks().get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    const patch = { ...req.body };
    if (patch.impact || patch.likelihood) {
      patch.score = score(patch.impact || cur.impact, patch.likelihood || cur.likelihood);
    }
    const next = await risks().update(req.params.id, patch);
    await audit(req, 'update', 'risk', req.params.id);
    res.json(next);
  }
);

router.delete('/risks/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const cur = await risks().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  await risks().remove(cur.id);
  await trash().insert({ id: cur.id, kind: 'risk', record: cur, deletedAt: new Date().toISOString(), by: req.user.email });
  await audit(req, 'delete', 'risk', cur.id);
  res.json({ ok: true });
});

router.delete('/risks/:id/permanent', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await trash().remove(req.params.id);
  await audit(req, 'permanent-delete', 'risk', req.params.id);
  res.json({ ok: true });
});

router.post('/risks/:id/restore', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const t = await trash().get(req.params.id);
  if (!t) return res.status(404).json({ error: 'not_found' });
  await risks().insert(t.record);
  await trash().remove(req.params.id);
  res.json({ ok: true });
});

router.post('/risks/:id/approve', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const next = await risks().update(req.params.id, { status: 'approved', approvedBy: req.user.email, approvedAt: new Date().toISOString() });
  if (!next) return res.status(404).json({ error: 'not_found' });
  await audit(req, 'approve', 'risk', req.params.id);
  res.json(next);
});

router.post('/risks/:id/treatments', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await risks().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const tp = { tpId: require('crypto').randomBytes(4).toString('hex'), ...(req.body || {}), createdAt: new Date().toISOString() };
  const treatments = [...(cur.treatments || []), tp];
  const next = await risks().update(req.params.id, { treatments });
  await audit(req, 'create', 'risk-treatment', `${cur.id}/${tp.tpId}`);
  res.json(next);
});

router.put('/risks/:id/treatments/:tpId', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await risks().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const treatments = (cur.treatments || []).map((t) => t.tpId === req.params.tpId ? { ...t, ...(req.body || {}) } : t);
  const next = await risks().update(req.params.id, { treatments });
  res.json(next);
});

router.delete('/risks/:id/treatments/:tpId', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await risks().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const treatments = (cur.treatments || []).filter((t) => t.tpId !== req.params.tpId);
  const next = await risks().update(req.params.id, { treatments });
  res.json(next);
});

module.exports = router;
