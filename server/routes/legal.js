'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, uploadDir } = require('./_helpers');

const COLLECTIONS = ['contracts', 'ndas', 'policies'];

router.get('/legal/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const out = {};
  for (const c of COLLECTIONS) out[c] = (await db.collection(c).list()).length;
  res.json(out);
});

router.get('/legal/contracts/expiring', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const horizon = new Date(Date.now() + 90 * 24 * 3600 * 1000);
  const all = await db.collection('contracts').list();
  res.json(all.filter((c) => c.expiresAt && new Date(c.expiresAt) <= horizon));
});

for (const c of COLLECTIONS) {
  router.get(`/legal/${c}`, auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection(c).list()));
  router.get(`/legal/${c}/:id`, auth.requireAuth, auth.authorizeReader, async (req, res) => {
    const r = await db.collection(c).get(req.params.id);
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.post(`/legal/${c}`, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(c).insert({ owner: req.user.email, ...(req.body || {}) });
    await audit(req, 'create', c, r.id);
    res.json(r);
  });
  router.put(`/legal/${c}/:id`, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(c).update(req.params.id, req.body || {});
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.delete(`/legal/${c}/:id`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    await db.collection(c).remove(req.params.id);
    res.json({ ok: true });
  });
}

router.post('/legal/contracts/:id/attachments', auth.requireAuth, auth.authorizeEditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const f = await db.collection('contractFiles').insert({
    refId: req.params.id, name: req.file.originalname, size: req.file.size, mime: req.file.mimetype,
    filename: req.file.filename, uploadedBy: req.user.email
  });
  res.json(f);
});

router.get('/legal/contracts/attachments/:fileId', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('contractFiles').get(req.params.fileId);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

module.exports = router;
