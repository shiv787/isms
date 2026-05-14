'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const db = require('../db/database');
const rbac = require('../rbacStore');
const bcrypt = require('bcryptjs');
const { audit } = require('./_helpers');

router.get('/dashboard', auth.requireAuth, auth.authorizeReader, async (_req, res) => {
  const counts = {};
  for (const c of [
    'templates', 'risks', 'goals', 'assets', 'suppliers', 'training',
    'contracts', 'gdpr_vvt', 'gdpr_incidents', 'soa'
  ]) {
    counts[c] = await db.collection(c).count();
  }
  res.json({ counts });
});

// Users
router.get('/admin/users', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const list = await rbac.listUsers();
  res.json(list.map(({ passwordHash, totpSecret, totpSecretPending, ...rest }) => rest));
});

router.post('/admin/users', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const { email, password, roles, name, entity } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email_and_password_required' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await rbac.createUser({ email, passwordHash, roles: roles || ['reader'], name, entity });
  await audit(req, 'create', 'user', user.id);
  const { passwordHash: _, ...safe } = user;
  res.json(safe);
});

router.put('/admin/users/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const patch = { ...(req.body || {}) };
  if (patch.password) {
    patch.passwordHash = await bcrypt.hash(patch.password, 10);
    delete patch.password;
  }
  const u = await rbac.updateUser(req.params.id, patch);
  if (!u) return res.status(404).json({ error: 'not_found' });
  await audit(req, 'update', 'user', req.params.id);
  const { passwordHash, totpSecret, totpSecretPending, ...safe } = u;
  res.json(safe);
});

router.delete('/admin/users/:id', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await rbac.deleteUser(req.params.id);
  await audit(req, 'delete', 'user', req.params.id);
  res.json({ ok: true });
});

// Custom lists
router.get('/admin/lists', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  res.json(await db.collection('customLists').list());
});

router.put('/admin/list/:listId', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const cur = await db.collection('customLists').get(req.params.listId);
  if (!cur) {
    const r = await db.collection('customLists').insert({ id: req.params.listId, items: (req.body && req.body.items) || [] });
    return res.json(r);
  }
  const r = await db.collection('customLists').update(req.params.listId, { items: (req.body && req.body.items) || [] });
  res.json(r);
});

router.post('/admin/list/:listId/reset', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await db.collection('customLists').remove(req.params.listId);
  res.json({ ok: true });
});

// Org settings / module toggles / role config / SMTP / security
router.get('/admin/org-settings', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const all = await db.collection('orgSettings').list();
  res.json(all[0] || {});
});
router.put('/admin/org-settings', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const all = await db.collection('orgSettings').list();
  if (all.length === 0) {
    const r = await db.collection('orgSettings').insert(req.body || {});
    return res.json(r);
  }
  const r = await db.collection('orgSettings').update(all[0].id, req.body || {});
  await audit(req, 'update', 'admin:org-settings');
  res.json(r);
});

router.get('/admin/modules', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const all = await db.collection('moduleToggles').list();
  res.json(all[0] || { modules: {} });
});
router.put('/admin/modules', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const all = await db.collection('moduleToggles').list();
  if (all.length === 0) return res.json(await db.collection('moduleToggles').insert(req.body || {}));
  res.json(await db.collection('moduleToggles').update(all[0].id, req.body || {}));
});

router.get('/admin/security', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const all = await db.collection('securitySettings').list();
  res.json(all[0] || { passwordPolicy: { minLength: 8 } });
});
router.put('/admin/security', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const all = await db.collection('securitySettings').list();
  if (all.length === 0) return res.json(await db.collection('securitySettings').insert(req.body || {}));
  res.json(await db.collection('securitySettings').update(all[0].id, req.body || {}));
});

router.get('/admin/role-settings', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const all = await db.collection('roleSettings').list();
  res.json(all[0] || {});
});
router.put('/admin/role-settings', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const all = await db.collection('roleSettings').list();
  if (all.length === 0) return res.json(await db.collection('roleSettings').insert(req.body || {}));
  res.json(await db.collection('roleSettings').update(all[0].id, req.body || {}));
});

// Audit log
router.get('/admin/audit-log', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const limit = Number(req.query.limit) || 500;
  res.json(await rbac.listAudit({ limit }));
});
router.delete('/admin/audit-log', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  await rbac.clearAudit();
  await audit(req, 'clear', 'audit-log');
  res.json({ ok: true });
});

// Full export
router.get('/admin/export', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  const collections = [
    'templates', 'risks', 'goals', 'assets', 'suppliers', 'training', 'soa',
    'contracts', 'ndas', 'policies', 'reviews', 'actions', 'meetings',
    'bcm_bia', 'bcm_plans', 'bcm_exercises',
    'gdpr_vvt', 'gdpr_av', 'gdpr_dsfa', 'gdpr_incidents', 'gdpr_dsar', 'gdpr_toms',
    'deletionLog', 'guidance', 'entities', 'customLists',
    'findings', 'acknowledgements'
  ];
  const out = {};
  for (const c of collections) out[c] = await db.collection(c).list();
  res.json(out);
});

// Maintenance cleanup — permanent-delete anything in trash older than 30 days
router.post('/admin/maintenance/cleanup', auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
  const trash = await db.collection('trash').list();
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  let removed = 0;
  for (const t of trash) {
    if (t.deletedAt && new Date(t.deletedAt).getTime() < cutoff) {
      await db.collection('trash').remove(t.id);
      removed++;
    }
  }
  await audit(req, 'cleanup', 'trash', null, { removed });
  res.json({ removed });
});

module.exports = router;
