'use strict';

const db = require('./db/database');

const users = () => db.collection('users');
const audit = () => db.collection('auditLog');

async function init() { await users(); await audit(); }

async function listUsers() { return users().list(); }
async function getUser(id) { return users().get(id); }

async function findByEmail(email) {
  const all = await users().list();
  return all.find((u) => u.email && u.email.toLowerCase() === String(email).toLowerCase()) || null;
}

async function createUser(u) {
  return users().insert({ disabled: false, ...u });
}

async function updateUser(id, patch) {
  return users().update(id, patch);
}

async function deleteUser(id) {
  return users().remove(id);
}

async function logAudit(entry) {
  return audit().insert({
    ts: new Date().toISOString(),
    user: entry.user || null,
    action: entry.action,
    resource: entry.resource,
    resourceId: entry.resourceId,
    detail: entry.detail || null
  });
}

async function listAudit(opts = {}) {
  const all = await audit().list();
  all.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
  return opts.limit ? all.slice(0, opts.limit) : all;
}

async function clearAudit() {
  await audit().replaceAll([]);
}

module.exports = {
  init, listUsers, getUser, findByEmail, createUser, updateUser, deleteUser,
  logAudit, listAudit, clearAudit
};
