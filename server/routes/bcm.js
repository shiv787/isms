'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, uploadDir } = require('./_helpers');

const COLLECTIONS = ['bia', 'plans', 'exercises'];

router.get('/bcm/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const out = {};
  for (const c of COLLECTIONS) out[c] = (await db.collection(`bcm_${c}`).list()).length;
  res.json(out);
});

for (const c of COLLECTIONS) {
  const path1 = `/bcm/${c}`;
  router.get(path1, auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection(`bcm_${c}`).list()));
  router.get(`${path1}/:id`, auth.requireAuth, auth.authorizeReader, async (req, res) => {
    const r = await db.collection(`bcm_${c}`).get(req.params.id);
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.post(path1, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(`bcm_${c}`).insert({ owner: req.user.email, ...(req.body || {}) });
    await audit(req, 'create', `bcm:${c}`, r.id);
    res.json(r);
  });
  router.put(`${path1}/:id`, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(`bcm_${c}`).update(req.params.id, req.body || {});
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.delete(`${path1}/:id`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    await db.collection(`bcm_${c}`).remove(req.params.id);
    res.json({ ok: true });
  });
}

router.post('/bcm/:collection/:id/upload', auth.requireAuth, auth.authorizeEditor, upload.single('file'), async (req, res) => {
  if (!COLLECTIONS.includes(req.params.collection)) return res.status(404).json({ error: 'unknown_collection' });
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const f = await db.collection('bcmFiles').insert({
    collection: req.params.collection, refId: req.params.id,
    name: req.file.originalname, size: req.file.size, mime: req.file.mimetype, filename: req.file.filename,
    uploadedBy: req.user.email
  });
  res.json(f);
});

router.get('/bcm/files/:fileId', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('bcmFiles').get(req.params.fileId);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

module.exports = router;
