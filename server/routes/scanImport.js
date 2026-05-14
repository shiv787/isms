'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const { upload, audit } = require('./_helpers');
const xml2js = require('xml2js');
const fs = require('fs');
const path = require('path');

router.post('/scan-import/xml', auth.requireAuth, auth.authorizeAuditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const xml = fs.readFileSync(req.file.path, 'utf8');
  const parsed = await xml2js.parseStringPromise(xml, { explicitArray: false, mergeAttrs: true });
  const findings = require('../ai/greenboneXmlParser').extract(parsed);
  for (const f of findings) {
    await db.collection('findings').insert({
      title: f.title, description: f.description, severity: f.severity, source: 'greenbone-xml',
      status: 'open', owner: req.user.email
    });
  }
  await audit(req, 'import', 'scan:xml', null, { count: findings.length });
  res.json({ imported: findings.length });
});

router.post('/scan-import/pdf', auth.requireAuth, auth.authorizeAuditor, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const pdfParse = require('pdf-parse');
  const buf = fs.readFileSync(req.file.path);
  const data = await pdfParse(buf);
  const findings = require('../ai/greenobonePdfParser').extract(data.text);
  for (const f of findings) {
    await db.collection('findings').insert({
      title: f.title, description: f.description, severity: f.severity, source: 'greenbone-pdf',
      status: 'open', owner: req.user.email
    });
  }
  await audit(req, 'import', 'scan:pdf', null, { count: findings.length });
  res.json({ imported: findings.length });
});

module.exports = router;
