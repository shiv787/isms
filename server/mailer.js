'use strict';

let transport = null;
let lastConfig = null;

function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  const cfg = {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  };
  const key = JSON.stringify(cfg);
  if (key === lastConfig && transport) return transport;
  const nodemailer = require('nodemailer');
  transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined
  });
  lastConfig = key;
  return transport;
}

async function send({ to, subject, text, html }) {
  const t = getTransport();
  if (!t) {
    console.log(`[mailer:noop] to=${to} subject=${subject}`);
    return { skipped: true };
  }
  const from = process.env.SMTP_FROM || 'isms-builder@localhost';
  return t.sendMail({ from, to, subject, text, html });
}

module.exports = { send };
