'use strict';

const express = require('express');
const router = express.Router();
const path = require('path');
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit, uploadDir } = require('./_helpers');
const reports = require('../reports');

// GDPR sub-modules:
//   /gdpr/dashboard         — counts + 72h breach timer status
//   /gdpr/dsb               — Data protection officer (Datenschutzbeauftragter)
//   /gdpr/deletion-log      — Records due for deletion
//   /gdpr/vvt               — Records of processing activities
//   /gdpr/av                — Auftragsverarbeitungsverträge / DPAs
//   /gdpr/dsfa              — Data protection impact assessments
//   /gdpr/incidents         — Privacy incidents (with 72h timer)
//   /gdpr/dsar              — Data subject access requests
//   /gdpr/toms              — Technical & organisational measures

const SUB = ['vvt', 'av', 'dsfa', 'incidents', 'dsar', 'toms'];

router.get('/gdpr/dashboard', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const out = {};
  for (const s of SUB) out[s] = (await db.collection(`gdpr_${s}`).list()).length;
  out.dsb = (await db.collection('gdpr_dsb').list()).length;
  out.deletionLog = (await db.collection('deletionLog').list()).length;
  const incidents = await db.collection('gdpr_incidents').list();
  const now = new Date();
  out.breachTimer = incidents
    .filter((i) => i.detectedAt && !i.reportedAt)
    .map((i) => {
      const elapsed = now - new Date(i.detectedAt);
      const remaining = 72 * 3600 * 1000 - elapsed;
      return { id: i.id, subject: i.subject, hoursRemaining: Math.max(0, Math.round(remaining / 3600000)) };
    });
  res.json(out);
});

// DSB
router.get('/gdpr/dsb', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection('gdpr_dsb').list()));
router.post('/gdpr/dsb', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const r = await db.collection('gdpr_dsb').insert(req.body || {});
  res.json(r);
});
router.post('/gdpr/dsb/upload', auth.requireAuth, auth.authorizeAuditor, upload.single('file'), async (req, res) => {
  const f = await db.collection('gdpr_dsbFiles').insert({
    name: req.file.originalname, size: req.file.size, mime: req.file.mimetype,
    filename: req.file.filename, uploadedBy: req.user.email
  });
  res.json(f);
});
router.get('/gdpr/dsb/file/:id', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('gdpr_dsbFiles').get(req.params.id);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

// Deletion log
router.get('/gdpr/deletion-log', auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection('deletionLog').list()));
router.get('/gdpr/deletion-log/due', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const today = new Date();
  const all = await db.collection('deletionLog').list();
  res.json(all.filter((d) => d.dueAt && new Date(d.dueAt) <= today));
});
router.get('/gdpr/deletion-log/upcoming', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const today = new Date();
  const horizon = new Date(today.getTime() + 30 * 24 * 3600 * 1000);
  const all = await db.collection('deletionLog').list();
  res.json(all.filter((d) => d.dueAt && new Date(d.dueAt) > today && new Date(d.dueAt) <= horizon));
});
router.post('/gdpr/deletion-log', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const r = await db.collection('deletionLog').insert({ owner: req.user.email, ...(req.body || {}) });
  await audit(req, 'create', 'gdpr:deletion-log', r.id);
  res.json(r);
});
router.put('/gdpr/deletion-log/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const r = await db.collection('deletionLog').update(req.params.id, req.body || {});
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});
router.delete('/gdpr/deletion-log/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  await db.collection('deletionLog').remove(req.params.id);
  res.json({ ok: true });
});

// VVT CSV export — must be registered BEFORE the generic /:id matcher below.
router.get('/gdpr/vvt/export', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await db.collection('gdpr_vvt').list();
  const rows = all.map(({ id, processName, purpose, dataCategories, retention, legalBasis, owner }) => ({
    id, processName, purpose,
    dataCategories: Array.isArray(dataCategories) ? dataCategories.join(';') : dataCategories,
    retention, legalBasis, owner
  }));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="vvt.csv"');
  res.send(reports.toCSV(rows));
});

// Generic CRUD for VVT, AV, DSFA, incidents, DSAR, TOMs
for (const s of SUB) {
  const c = `gdpr_${s}`;
  router.get(`/gdpr/${s}`, auth.requireAuth, auth.authorizeReader, async (_req, res) => res.json(await db.collection(c).list()));
  router.get(`/gdpr/${s}/:id`, auth.requireAuth, auth.authorizeReader, async (req, res) => {
    const r = await db.collection(c).get(req.params.id);
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.post(`/gdpr/${s}`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    const r = await db.collection(c).insert({ owner: req.user.email, ...(req.body || {}) });
    await audit(req, 'create', `gdpr:${s}`, r.id);
    if (s === 'incidents' && !r.detectedAt) {
      await db.collection(c).update(r.id, { detectedAt: new Date().toISOString() });
    }
    res.json(r);
  });
  router.put(`/gdpr/${s}/:id`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    const r = await db.collection(c).update(req.params.id, req.body || {});
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });
  router.delete(`/gdpr/${s}/:id`, auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
    await db.collection(c).remove(req.params.id);
    res.json({ ok: true });
  });
}

// AV upload + file download
router.post('/gdpr/av/:id/upload', auth.requireAuth, auth.authorizeAuditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const f = await db.collection('gdpr_avFiles').insert({
    refId: req.params.id, name: req.file.originalname, size: req.file.size, mime: req.file.mimetype,
    filename: req.file.filename, uploadedBy: req.user.email
  });
  res.json(f);
});
router.get('/gdpr/av/:id/file/:fileId', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const f = await db.collection('gdpr_avFiles').get(req.params.fileId);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.download(path.join(uploadDir, f.filename), f.name);
});

module.exports = router;
