'use strict';

// Generic CRUD-with-trash router factory. Used for collections that don't need
// custom workflow rules. Modules with bespoke business logic (templates, risks,
// gdpr) implement their own routers.

const express = require('express');
const auth = require('../auth');
const db = require('../db/database');
const { audit } = require('./_helpers');

function buildCrud({
  basePath, collection, resource,
  createRank = 2, updateRank = 2, deleteRank = 4,
  summary, extras
}) {
  const router = express.Router();
  const store = () => db.collection(collection);
  const trash = () => db.collection('trash');

  if (summary) {
    router.get(`${basePath}/summary`, auth.requireAuth, auth.authorizeReader, summary);
  }

  router.get(basePath, auth.requireAuth, auth.authorizeReader, async (_req, res) => {
    res.json(await store().list());
  });

  router.get(`${basePath}/:id`, auth.requireAuth, auth.authorizeReader, async (req, res) => {
    const r = await store().get(req.params.id);
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });

  router.post(basePath, auth.requireAuth, auth.authorize(createRank), async (req, res) => {
    const r = await store().insert({
      owner: req.user.email,
      entity: req.user.entity || 'root',
      ...(req.body || {})
    });
    await audit(req, 'create', resource, r.id);
    res.json(r);
  });

  router.put(`${basePath}/:id`, auth.requireAuth, auth.authorize(updateRank), async (req, res) => {
    const r = await store().update(req.params.id, req.body || {});
    if (!r) return res.status(404).json({ error: 'not_found' });
    await audit(req, 'update', resource, req.params.id);
    res.json(r);
  });

  router.delete(`${basePath}/:id`, auth.requireAuth, auth.authorize(deleteRank), async (req, res) => {
    const cur = await store().get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    await store().remove(cur.id);
    await trash().insert({ id: cur.id, kind: resource, record: cur, deletedAt: new Date().toISOString(), by: req.user.email });
    await audit(req, 'delete', resource, cur.id);
    res.json({ ok: true });
  });

  router.delete(`${basePath}/:id/permanent`, auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
    await trash().remove(req.params.id);
    await audit(req, 'permanent-delete', resource, req.params.id);
    res.json({ ok: true });
  });

  router.post(`${basePath}/:id/restore`, auth.requireAuth, auth.authorizeAdmin, async (req, res) => {
    const t = await trash().get(req.params.id);
    if (!t) return res.status(404).json({ error: 'not_found' });
    await store().insert(t.record);
    await trash().remove(req.params.id);
    res.json({ ok: true });
  });

  if (typeof extras === 'function') extras(router, { store, trash });

  return router;
}

module.exports = buildCrud;
