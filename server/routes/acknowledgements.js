'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const mailer = require('../mailer');
const { audit } = require('./_helpers');

// An ack campaign attaches a policy to a list of users and tracks who acked.
router.get('/acknowledgements', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await db.collection('acknowledgements').list());
});

router.get('/acknowledgements/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await db.collection('acknowledgements').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.post('/acknowledgements', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const { policyId, audience, dueAt } = req.body || {};
  if (!policyId || !Array.isArray(audience)) return res.status(400).json({ error: 'invalid_body' });
  const token = require('crypto').randomBytes(16).toString('hex');
  const campaign = await db.collection('acknowledgements').insert({
    policyId, dueAt: dueAt || null, owner: req.user.email,
    token,
    audience: audience.map((email) => ({ email, status: 'pending' })),
    createdAt: new Date().toISOString()
  });
  for (const a of audience) {
    await mailer.send({
      to: a,
      subject: '[ISMS] Policy acknowledgement requested',
      text: `Please acknowledge the policy at /ack/${campaign.id}?email=${encodeURIComponent(a)}&t=${token}`
    }).catch(() => {});
  }
  await audit(req, 'create', 'ack-campaign', campaign.id);
  res.json(campaign);
});

router.delete('/acknowledgements/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  await db.collection('acknowledgements').remove(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
