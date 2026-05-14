'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const reports = require('../reports');
const { audit } = require('./_helpers');

const soa = () => db.collection('soa');
const fwSettings = () => db.collection('soaFrameworks');
const crossmap = () => db.collection('soaCrossmap');

router.get('/soa', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await soa().list());
});

router.get('/soa/frameworks', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await soa().list();
  const set = new Set(all.map((c) => c.framework));
  res.json([...set]);
});

router.get('/soa/summary', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await reports.framework());
});

router.get('/soa/crossmap', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  res.json(await crossmap().list());
});

router.get('/soa/export', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const all = await soa().list();
  const rows = all.map(({ framework, ref, title, applicable, status, owner }) => ({
    framework, ref, title, applicable: applicable !== false, status, owner: owner || ''
  }));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="soa.csv"');
  res.send(reports.toCSV(rows));
});

router.put('/soa/:id', auth.requireAuth, auth.authorizeAuditor, async (req, res) => {
  const cur = await soa().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const next = await soa().update(req.params.id, req.body || {});
  await audit(req, 'update', 'soa', req.params.id);
  res.json(next);
});

router.get('/soa/:id/crossmap', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const cur = await soa().get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'not_found' });
  const all = await crossmap().list();
  res.json(all.filter((x) => x.from === req.params.id || x.to === req.params.id));
});

router.get('/admin/soa-frameworks', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  res.json(await fwSettings().list());
});

router.put('/admin/soa-frameworks', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await fwSettings().replaceAll(Array.isArray(req.body) ? req.body : []);
  await audit(req, 'update', 'admin:soa-frameworks');
  res.json({ ok: true });
});

module.exports = router;
