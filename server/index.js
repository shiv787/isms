'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const express = require('express');

const auth = require('./auth');
const storage = require('./storage');
const rbacStore = require('./rbacStore');
const testUsers = require('./testUsers');
const notifier = require('./notifier');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(auth.cookieParser);

// /ui static — login pages are public; everything else is gated by auth middleware
const uiDir = path.join(__dirname, '..', 'ui');
app.get('/', (_req, res) => res.redirect('/ui/'));
app.use('/ui', (req, res, next) => {
  const publicFiles = new Set([
    '/login.html', '/login-submit.js', '/logincheck.js', '/qr2fa.js',
    '/style.css', '/favicon.ico', '/isms-builder-banner.png'
  ]);
  // language packs are public so the login page can localise
  if (req.path.startsWith('/i18n/') || req.path.startsWith('/vendor/')) return next();
  if (publicFiles.has(req.path)) return next();
  return auth.requireAuth(req, res, next);
}, express.static(uiDir, { fallthrough: true, index: 'index.html' }));

// Mount routes
const mount = (p, mod) => app.use(p, require(mod));
mount('/', './routes/auth');
mount('/', './routes/templates');
mount('/', './routes/soa');
mount('/', './routes/risks');
mount('/', './routes/goals');
mount('/', './routes/assets');
mount('/', './routes/governance');
mount('/', './routes/bcm');
mount('/', './routes/calendar');
mount('/', './routes/guidance');
mount('/', './routes/gdpr');
mount('/', './routes/reports');
mount('/', './routes/legal');
mount('/', './routes/training');
mount('/', './routes/admin');
mount('/', './routes/public');
mount('/', './routes/trash');
mount('/', './routes/suppliers');
mount('/', './routes/findings');
mount('/', './routes/scanImport');
mount('/', './routes/ai');
mount('/', './routes/orgUnits');
mount('/', './routes/acknowledgements');
mount('/', './routes/ackPublic');

if (process.env.NODE_ENV !== 'production') mount('/', './testUsers');

// 404 + error handlers
app.use((req, res) => res.status(404).json({ error: 'not_found', path: req.path }));
app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(err.status || 500).json({ error: err.code || 'internal_error', message: err.message });
});

async function bootstrap() {
  await storage.init();
  await rbacStore.init();
  await auth.bootstrap();
  await notifier.start();

  // 30-day autopurge of soft-deleted records
  const trash = require('./db/jsonStore').collection('trash');
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  const all = await trash.list();
  for (const t of all) {
    if (t.deletedAt && new Date(t.deletedAt).getTime() < cutoff) await trash.remove(t.id);
  }

  const seed = require('./seed');
  await seed.runOnce();
}

if (require.main === module) {
  bootstrap().then(() => {
    const PORT = Number(process.env.PORT || 3000);
    const certFile = process.env.SSL_CERT_FILE;
    const keyFile = process.env.SSL_KEY_FILE;
    if (certFile && keyFile && fs.existsSync(certFile) && fs.existsSync(keyFile)) {
      const opts = { cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) };
      https.createServer(opts, app).listen(PORT, () => {
        console.log(`[isms] HTTPS listening on :${PORT}`);
      });
    } else {
      http.createServer(app).listen(PORT, () => {
        console.log(`[isms] HTTP listening on :${PORT}`);
      });
    }
  }).catch((err) => {
    console.error('[bootstrap] fatal', err);
    process.exit(1);
  });
}

module.exports = { app, bootstrap };
