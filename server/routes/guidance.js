'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, uploadDir } = require('./_helpers');

router.get('/guidance', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const q = (req.query && req.query.q || '').toLowerCase();
  let all = await db.collection('guidance').list();
  if (q) all = all.filter((g) => (g.title || '').toLowerCase().includes(q) || (g.body || '').toLowerCase().includes(q));
  res.json(all);
});

router.get('/guidance/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const r = await db.collection('guidance').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.post('/guidance', auth.requireAuth, auth.authorizeEditor, async (req, res) => {
  const r = await db.collection('guidance').insert(req.body || {});
  await audit(req, 'create', 'guidance', r.id);
  res.json(r);
});

router.put('/guidance/:id', auth.requireAuth, auth.authorizeEditor, async (req, res) => {
  const r = await db.collection('guidance').update(req.params.id, req.body || {});
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

router.delete('/guidance/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  await db.collection('guidance').remove(req.params.id);
  res.json({ ok: true });
});

router.post('/guidance/upload', auth.requireAuth, auth.authorizeEditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const f = await db.collection('guidanceFiles').insert({
    name: req.file.originalname, size: req.file.size, mime: req.file.mimetype,
    filename: req.file.filename, uploadedBy: req.user.email
  });
  res.json(f);
});

router.get('/guidance/:id/file', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('guidanceFiles').get(req.params.id);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

module.exports = router;
