'use strict';

// Test-only routes. Mounted only when NODE_ENV !== 'production'. Used by the
// Jest suite to bypass interactive login.

const express = require('express');
const router = express.Router();
const auth = require('./auth');
const rbacStore = require('./rbacStore');
const bcrypt = require('bcryptjs');

router.post('/test/users', async (req, res) => {
  const { email, password, roles = ['reader'] } = req.body || {};
  const passwordHash = await bcrypt.hash(password || 'pass1234', 4);
  const user = await rbacStore.createUser({ email, passwordHash, roles, name: email });
  res.json(user);
});

router.post('/test/login', async (req, res) => {
  const r = await auth.login(req.body.email, req.body.password, req.body.totp);
  if (r.error) return res.status(401).json(r);
  auth.setSessionCookie(res, r.token);
  res.json({ ok: true, user: r.user });
});

module.exports = router;
