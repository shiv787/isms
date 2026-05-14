'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const bcrypt = require('bcryptjs');
const twoFA = require('../2faSetup');
const rbac = require('../rbacStore');
const { audit } = require('./_helpers');

router.post('/login', async (req, res) => {
  const { email, password, totp } = req.body || {};
  const r = await auth.login(email, password, totp);
  if (r.error) {
    if (r.error === 'totp_required') return res.status(200).json({ totpRequired: true });
    return res.status(401).json(r);
  }
  auth.setSessionCookie(res, r.token);
  await audit({ user: r.user }, 'login', 'session', r.user.id);
  res.json({ ok: true, user: { id: r.user.id, email: r.user.email, roles: r.user.roles, name: r.user.name } });
});

router.get('/whoami', auth.requireAuth, (req, res) => {
  const { id, email, roles, name, entity, totpSecret } = req.user;
  res.json({ id, email, roles, name, entity, twoFactorEnabled: !!totpSecret });
});

router.get('/logout', auth.requireAuth, async (req, res) => {
  auth.clearSessionCookie(res);
  await audit(req, 'logout', 'session', req.user.id);
  res.json({ ok: true });
});

router.put('/me/password', auth.requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 8) return res.status(400).json({ error: 'password_too_short' });
  const ok = await bcrypt.compare(currentPassword || '', req.user.passwordHash || '');
  if (!ok) return res.status(403).json({ error: 'invalid_current_password' });
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await rbac.updateUser(req.user.id, { passwordHash });
  await audit(req, 'update', 'user-password', req.user.id);
  res.json({ ok: true });
});

router.get('/2fa/setup', auth.requireAuth, async (req, res) => {
  const r = await twoFA.beginSetup(req.user);
  res.json(r);
});

router.post('/2fa/verify', auth.requireAuth, async (req, res) => {
  const r = await twoFA.confirmSetup(req.user, req.body && req.body.token);
  if (r.error) return res.status(400).json(r);
  await audit(req, 'enable', '2fa', req.user.id);
  res.json(r);
});

router.delete('/2fa', auth.requireAuth, async (req, res) => {
  await twoFA.disable(req.user);
  await audit(req, 'disable', '2fa', req.user.id);
  res.json({ ok: true });
});

module.exports = router;
