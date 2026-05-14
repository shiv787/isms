'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const mailer = require('../mailer');
const { audit } = require('./_helpers');

router.get('/public/entities', async (_req, res) => {
  const all = await db.collection('entities').list();
  res.json(all.map(({ id, name }) => ({ id, name })));
});

router.post('/public/incident', async (req, res) => {
  const b = req.body || {};
  if (!b.subject || !b.description) return res.status(400).json({ error: 'missing_fields' });
  const r = await db.collection('publicIncidents').insert({
    subject: b.subject,
    description: b.description,
    reporterEmail: b.reporterEmail || null,
    reporterName: b.reporterName || null,
    entity: b.entity || 'root',
    status: 'new',
    detectedAt: new Date().toISOString()
  });
  const settings = (await db.collection('orgSettings').list())[0] || {};
  if (settings.incidentNotify) {
    await mailer.send({
      to: settings.incidentNotify,
      subject: `[ISMS] New incident: ${r.subject}`,
      text: `${r.description}\n\nReported by: ${r.reporterEmail || 'anonymous'}`
    }).catch(() => {});
  }
  res.json({ id: r.id, status: r.status });
});

router.get('/public/incidents', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await db.collection('publicIncidents').list());
});

router.get('/public/incident/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await db.collection('publicIncidents').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.put('/public/incident/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const r = await db.collection('publicIncidents').update(req.params.id, req.body || {});
  if (!r) return res.status(404).json({ error: 'not_found' });
  await audit(req, 'update', 'public-incident', req.params.id);
  res.json(r);
});

router.delete('/public/incident/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await db.collection('publicIncidents').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  await db.collection('publicIncidents').remove(cur.id);
  await db.collection('trash').insert({ id: cur.id, kind: 'public-incident', record: cur, deletedAt: new Date().toISOString(), by: req.user.email });
  res.json({ ok: true });
});

router.delete('/public/incident/:id/permanent', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await db.collection('trash').remove(req.params.id);
  res.json({ ok: true });
});

router.post('/public/incident/:id/restore', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const t = await db.collection('trash').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'not_found' });
  await db.collection('publicIncidents').insert(t.record);
  await db.collection('trash').remove(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
