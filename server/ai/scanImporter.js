'use strict';

const xmlParser = require('./greenboneXmlParser');
const pdfParser = require('./greenobonePdfParser');
const db = require('../db/database');

async function importFindings(findings, source, owner) {
  for (const f of findings) {
    await db.collection('findings').insert({
      title: f.title, description: f.description, severity: f.severity,
      source, status: 'open', owner
    });
  }
  return findings.length;
}

module.exports = { xmlParser, pdfParser, importFindings };
