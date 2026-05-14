'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const rbacStore = require('./rbacStore');

const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('[auth] WARNING: JWT_SECRET not set, using ephemeral secret — sessions will not survive restart');
}
if (SECRET.length < 32) {
  console.warn('[auth] WARNING: JWT_SECRET shorter than 32 chars');
}

const COOKIE = 'isms_session';
const TTL_HOURS = 12;

function cookieParser(req, _res, next) {
  const header = req.headers.cookie || '';
  req.cookies = Object.fromEntries(
    header.split(';').map((p) => p.trim()).filter(Boolean).map((kv) => {
      const i = kv.indexOf('=');
      return [decodeURIComponent(kv.slice(0, i)), decodeURIComponent(kv.slice(i + 1))];
    })
  );
  next();
}

function sign(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: `${TTL_HOURS}h` });
}

function verify(token) {
  try { return jwt.verify(token, SECRET); } catch { return null; }
}

function setSessionCookie(res, token) {
  const parts = [
    `${COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${TTL_HOURS * 3600}`
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Max-Age=0`);
}

function readSession(req) {
  const t = req.cookies && req.cookies[COOKIE];
  if (!t) return null;
  const p = verify(t);
  if (!p) return null;
  return p;
}

async function loadUser(session) {
  if (!session || !session.uid) return null;
  return rbacStore.getUser(session.uid);
}

async function requireAuth(req, res, next) {
  const s = readSession(req);
  const user = s && await loadUser(s);
  if (!user || user.disabled) {
    // Only redirect when the browser explicitly asked for HTML — JSON clients
    // and supertest get a clean 401.
    const accept = req.headers.accept || '';
    if (accept.includes('text/html') && !accept.includes('application/json')) {
      return res.redirect('/ui/login.html');
    }
    return res.status(401).json({ error: 'unauthorized' });
  }
  req.user = user;
  req.session = s;
  next();
}

const RANKS = { reader: 1, editor: 2, dept_head: 2, contentowner: 3, auditor: 3, admin: 4 };
function maxRank(user) {
  const roles = Array.isArray(user.roles) ? user.roles : [user.role || 'reader'];
  return roles.reduce((m, r) => Math.max(m, RANKS[r] || 0), 0);
}

function authorize(minRank) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'unauthorized' });
    if (maxRank(req.user) < minRank) return res.status(403).json({ error: 'forbidden' });
    next();
  };
}

const authorizeReader = authorize(1);
const authorizeEditor = authorize(2);
const authorizeAuditor = authorize(3);
const authorizeAdmin = authorize(4);

async function login(email, password, totp) {
  const user = await rbacStore.findByEmail(email);
  if (!user || user.disabled) return { error: 'invalid_credentials' };
  const ok = await bcrypt.compare(password, user.passwordHash || '');
  if (!ok) return { error: 'invalid_credentials' };
  if (user.totpSecret) {
    if (!totp) return { error: 'totp_required', uid: user.id };
    const totpLib = require('./totp');
    if (!totpLib.verify(user.totpSecret, totp)) return { error: 'invalid_totp' };
  }
  const token = sign({ uid: user.id, email: user.email, roles: user.roles });
  return { token, user };
}

async function bootstrap() {
  const users = await rbacStore.listUsers();
  if (users.length > 0) return;
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || 'adminpass';
  const passwordHash = await bcrypt.hash(password, 10);
  await rbacStore.createUser({
    email, passwordHash, name: 'Administrator',
    roles: ['admin'], entity: 'root', createdAt: new Date().toISOString()
  });
  console.log(`[auth] bootstrap admin created: ${email}`);
}

module.exports = {
  cookieParser, requireAuth, authorize,
  authorizeReader, authorizeEditor, authorizeAuditor, authorizeAdmin,
  maxRank, login, sign, verify, setSessionCookie, clearSessionCookie,
  readSession, bootstrap, SECRET
};
