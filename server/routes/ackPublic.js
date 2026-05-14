'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/ack/:campaignId', async (req, res) => {
  const c = await db.collection('acknowledgements').get(req.params.campaignId);
  if (!c) return res.status(404).json({ error: 'not_found' });
  const policy = await db.collection('templates').get(c.policyId);
  res.json({
    campaignId: c.id,
    policy: policy ? { id: policy.id, title: policy.title, version: policy.version, body: policy.body } : null,
    dueAt: c.dueAt
  });
});

router.post('/ack/:campaignId/sign', async (req, res) => {
  const { email, token } = req.body || {};
  const c = await db.collection('acknowledgements').get(req.params.campaignId);
  if (!c) return res.status(404).json({ error: 'not_found' });
  if (token && c.token && token !== c.token) return res.status(403).json({ error: 'invalid_token' });
  const audience = (c.audience || []).map((a) =>
    a.email === email ? { ...a, status: 'acknowledged', ackedAt: new Date().toISOString(), ackIp: req.ip } : a
  );
  await db.collection('acknowledgements').update(c.id, { audience });
  await db.collection('ackEvents').insert({
    campaignId: c.id, email, ackedAt: new Date().toISOString(),
    ip: req.ip, userAgent: req.headers['user-agent'] || null
  });
  res.json({ ok: true });
});

module.exports = router;
