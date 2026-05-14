'use strict';

const db = require('./db/database');

function pct(part, total) { return total === 0 ? 0 : Math.round((part / total) * 100); }

async function compliance() {
  const soa = await db.collection('soa').list();
  const applicable = soa.filter((c) => c.applicable !== false);
  const implemented = applicable.filter((c) => c.status === 'implemented');
  return {
    totalControls: soa.length,
    applicable: applicable.length,
    implemented: implemented.length,
    coverage: pct(implemented.length, applicable.length)
  };
}

async function framework() {
  const soa = await db.collection('soa').list();
  const byFw = {};
  for (const c of soa) {
    const fw = c.framework || 'unspecified';
    if (!byFw[fw]) byFw[fw] = { total: 0, implemented: 0 };
    byFw[fw].total++;
    if (c.status === 'implemented') byFw[fw].implemented++;
  }
  return Object.entries(byFw).map(([fw, v]) => ({
    framework: fw, total: v.total, implemented: v.implemented, coverage: pct(v.implemented, v.total)
  }));
}

async function gap() {
  const soa = await db.collection('soa').list();
  return soa.filter((c) => c.applicable !== false && c.status !== 'implemented')
    .map(({ id, framework, ref, title, status, owner }) => ({ id, framework, ref, title, status, owner }));
}

async function templatesReport() {
  const t = await db.collection('templates').list();
  const byType = {};
  const byStatus = {};
  for (const r of t) {
    byType[r.type] = (byType[r.type] || 0) + 1;
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  }
  return { total: t.length, byType, byStatus };
}

async function auditReport() {
  const log = await require('./rbacStore').listAudit({ limit: 1000 });
  return { count: log.length, entries: log };
}

async function reviewsReport() {
  const reviews = await db.collection('reviews').list();
  const overdue = reviews.filter((r) => r.dueAt && new Date(r.dueAt) < new Date() && r.status !== 'done');
  return { total: reviews.length, overdue: overdue.length, items: reviews };
}

async function matrix() {
  // Controls × frameworks coverage matrix
  const soa = await db.collection('soa').list();
  const frameworks = [...new Set(soa.map((c) => c.framework))];
  return frameworks.map((fw) => ({
    framework: fw,
    controls: soa.filter((c) => c.framework === fw).map((c) => ({ ref: c.ref, status: c.status }))
  }));
}

function toCSV(rows) {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

module.exports = { compliance, framework, gap, templatesReport, auditReport, reviewsReport, matrix, toCSV };
