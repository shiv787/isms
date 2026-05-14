'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, uploadDir } = require('./_helpers');

const COLLECTIONS = ['reviews', 'actions', 'meetings'];
const isCollection = (c) => COLLECTIONS.includes(c);

router.get('/governance/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const out = {};
  for (const c of COLLECTIONS) out[c] = (await db.collection(c).list()).length;
  const reviews = await db.collection('reviews').list();
  out.overdueReviews = reviews.filter((r) => r.dueAt && new Date(r.dueAt) < new Date() && r.status !== 'done').length;
  res.json(out);
});

for (const c of COLLECTIONS) {
  router.get(`/${c}`, auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection(c).list()));
  router.get(`/${c}/:id`, auth.requireAuth, auth.authorizeReader, async (req, res) => {
    const r = await db.collection(c).get(req.params.id);
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.post(`/${c}`, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(c).insert({ owner: req.user.email, ...(req.body || {}) });
    await audit(req, 'create', c, r.id);
    res.json(r);
  });
  router.put(`/${c}/:id`, auth.requireAuth, auth.authorizeEditor, async (req, res) => {
    const r = await db.collection(c).update(req.params.id, req.body || {});
    if (!r) return res.status(404).json({ error: 'not_found' });
    await audit(req, 'update', c, req.params.id);
    res.json(r);
  });
  router.delete(`/${c}/:id`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    await db.collection(c).remove(req.params.id);
    await audit(req, 'delete', c, req.params.id);
    res.json({ ok: true });
  });
}

router.post('/:collection/:id/upload', auth.requireAuth, auth.authorizeEditor, upload.single('file'), async (req, res) => {
  if (!isCollection(req.params.collection)) return res.status(404).json({ error: 'unknown_collection' });
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const f = await db.collection('governanceFiles').insert({
    collection: req.params.collection,
    refId: req.params.id,
    name: req.file.originalname,
    size: req.file.size,
    mime: req.file.mimetype,
    filename: req.file.filename,
    uploadedBy: req.user.email
  });
  await audit(req, 'attach', req.params.collection, req.params.id, { file: f.id });
  res.json(f);
});

router.get('/files/:fileId', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('governanceFiles').get(req.params.fileId);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

module.exports = router;
