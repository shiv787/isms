'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../auth');
const lexical = require('../ai/lexicalSearch');
const embedder = require('../ai/embedder');

router.get('/ai/search', auth.requireAuth, auth.authorizeReader, async (req, res) => {
  const q = String((req.query && req.query.q) || '').trim();
  if (!q) return res.json([]);
  if (process.env.OLLAMA_HOST) {
    try {
      const r = await embedder.search(q, { limit: Number(req.query.limit) || 20 });
      return res.json(r);
    } catch (e) {
      console.warn('[ai] embedder failed, falling back to lexical', e.message);
    }
  }
  res.json(await lexical.search(q, { limit: Number(req.query.limit) || 20 }));
});

router.post('/ai/reindex', auth.requireAuth, auth.authorizeAdmin, async (_req, res) => {
  if (!process.env.OLLAMA_HOST) return res.json({ skipped: true, reason: 'no_ollama_host' });
  const n = await embedder.reindex();
  res.json({ reindexed: n });
});

module.exports = router;
