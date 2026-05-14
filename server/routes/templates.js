'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, ownerOrAuditor, uploadDir } = require('./_helpers');

const templates = () => db.collection('templates');
const trash = () => db.collection('trash');
const history = () => db.collection('templateHistory');
const statusHist = () => db.collection('templateStatusHistory');
const attachments = () => db.collection('templateAttachments');

const TYPES = new Set(['policy', 'procedure', 'release', 'incident', 'soa', 'standard']);

router.get('/templates', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await templates().list());
});

router.get('/templates/tree', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await templates().list();
  const byParent = new Map();
  for (const t of all) {
    const p = t.parent || null;
    if (!byParent.has(p)) byParent.set(p, []);
    byParent.get(p).push(t);
  }
  const build = (parent) => (byParent.get(parent) || []).map((t) => ({ ...t, children: build(t.id) }));
  res.json(build(null));
});

router.post('/templates/reorder', auth.requireAuth, auth.authorizeEditor, async (req, res) => {
  const order = Array.isArray(req.body && req.body.order) ? req.body.order : [];
  for (let i = 0; i < order.length; i++) {
    await templates().update(order[i], { sortOrder: i });
  }
  res.json({ ok: true });
});

router.post('/template', auth.requireAuth, auth.authorizeEditor, async (req, res) => {
  const t = req.body || {};
  if (!TYPES.has(t.type)) return res.status(400).json({ error: 'invalid_type' });
  if (!t.title) return res.status(400).json({ error: 'title_required' });
  const r = await templates().insert({
    type: t.type,
    title: t.title,
    body: t.body || '',
    status: t.status || 'draft',
    version: 1,
    owner: t.owner || req.user.email,
    parent: t.parent || null,
    entity: t.entity || req.user.entity || 'root',
    tags: t.tags || []
  });
  await audit(req, 'create', `template:${r.type}`, r.id);
  await statusHist().insert({ templateId: r.id, status: r.status, ts: new Date().toISOString(), by: req.user.email });
  res.json(r);
});

router.get('/template/:type/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const t = await templates().get(req.params.id);
  if (!t || t.type !== req.params.type) return res.status(404).json({ error: 'not_found' });
  res.json(t);
});

router.put('/template/:type/:id', auth.requireAuth,
  ownerOrAuditor(async (req) => {
    const t = await templates().get(req.params.id);
    return t && t.owner;
  }),
  async (req, res) => {
    const cur = await templates().get(req.params.id);
    if (!cur || cur.type !== req.params.type) return res.status(404).json({ error: 'not_found' });
    await history().insert({ templateId: cur.id, snapshot: cur, ts: new Date().toISOString(), by: req.user.email });
    const patch = { ...req.body, version: (cur.version || 1) + 1 };
    if (req.body && req.body.status && req.body.status !== cur.status) {
      await statusHist().insert({ templateId: cur.id, status: req.body.status, prevStatus: cur.status, ts: new Date().toISOString(), by: req.user.email });
    }
    const next = await templates().update(req.params.id, patch);
    await audit(req, 'update', `template:${cur.type}`, cur.id);
    res.json(next);
  }
);

router.put('/template/:type/:id/move', auth.requireAuth, auth.authorizeEditor, async (req, res) => {
  const { parent } = req.body || {};
  const r = await templates().update(req.params.id, { parent: parent || null });
  if (!r) return res.status(404).json({ error: 'not_found' });
  await audit(req, 'move', `template:${req.params.type}`, req.params.id, { parent });
  res.json(r);
});

router.delete('/template/:type/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await templates().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  await templates().remove(cur.id);
  await trash().insert({ id: cur.id, kind: `template:${cur.type}`, record: cur, deletedAt: new Date().toISOString(), by: req.user.email });
  await audit(req, 'delete', `template:${cur.type}`, cur.id);
  res.json({ ok: true });
});

router.delete('/template/:type/:id/permanent', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await trash().remove(req.params.id);
  await audit(req, 'permanent-delete', `template:${req.params.type}`, req.params.id);
  res.json({ ok: true });
});

router.post('/template/:type/:id/restore', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const t = await trash().get(req.params.id);
  if (!t || !t.record) return res.status(404).json({ error: 'not_found' });
  await templates().insert(t.record);
  await trash().remove(req.params.id);
  await audit(req, 'restore', `template:${req.params.type}`, req.params.id);
  res.json({ ok: true });
});

router.get('/template/:type/:id/history', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const all = await history().list({ templateId: req.params.id });
  all.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
  res.json(all);
});

router.get('/template/:type/:id/status-history', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const all = await statusHist().list({ templateId: req.params.id });
  all.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
  res.json(all);
});

router.post('/template/:type/:id/attachments', auth.requireAuth, auth.authorizeEditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const att = await attachments().insert({
    templateId: req.params.id,
    name: req.file.originalname,
    size: req.file.size,
    mime: req.file.mimetype,
    filename: req.file.filename,
    uploadedBy: req.user.email
  });
  await audit(req, 'attach', `template:${req.params.type}`, req.params.id, { att: att.id });
  res.json(att);
});

router.get('/template/:type/:id/attachments', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  res.json(await attachments().list({ templateId: req.params.id }));
});

router.get('/template/:type/:id/attachments/:attId/file', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const a = await attachments().get(req.params.attId);
  if (!a) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, a.filename), a.name);
});

router.delete('/template/:type/:id/attachments/:attId', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const a = await attachments().get(req.params.attId);
  if (!a) return res.status(404).json({ error: 'not_found' });
  try { fs.unlinkSync(path.join(uploadDir, a.filename)); } catch {}
  await attachments().remove(a.id);
  await audit(req, 'unattach', `template:${req.params.type}`, req.params.id, { att: a.id });
  res.json({ ok: true });
});

module.exports = router;
