'use strict';

const http = require('http');
const https = require('https');
const url = require('url');
const store = require('./embeddingStore');
const lexical = require('./lexicalSearch');
const db = require('../db/database');

function fetchJson(target, body) {
  return new Promise((resolve, reject) => {
    const u = url.parse(target);
    const lib = u.protocol === 'https:' ? https : http;
    const data = body ? JSON.stringify(body) : null;
    const req = lib.request({
      hostname: u.hostname, port: u.port, path: u.path,
      method: body ? 'POST' : 'GET',
      headers: data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        try { resolve(JSON.parse(text)); }
        catch (e) { reject(new Error(`bad json from ${target}: ${text.slice(0, 200)}`)); }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function embed(text) {
  const host = process.env.OLLAMA_HOST;
  if (!host) throw new Error('OLLAMA_HOST not set');
  const model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
  const r = await fetchJson(`${host.replace(/\/$/, '')}/api/embeddings`, { model, prompt: text });
  return r.embedding;
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

async function search(query, { limit = 20 } = {}) {
  const qv = await embed(query);
  const all = await store.list();
  const ranked = all.map((e) => ({ ...e, score: cosine(qv, e.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  // Mix with lexical for robustness
  const lex = await lexical.search(query, { limit });
  const seen = new Set(ranked.map((r) => `${r.collection}/${r.refId}`));
  for (const l of lex) {
    if (!seen.has(`${l.collection}/${l.id}`)) ranked.push({ collection: l.collection, refId: l.id, title: l.title, snippet: l.snippet, score: l.score / 100 });
  }
  return ranked.slice(0, limit);
}

async function reindex() {
  await store.clear();
  let n = 0;
  for (const col of ['templates', 'risks', 'guidance', 'soa', 'findings']) {
    const rows = await db.collection(col).list();
    for (const r of rows) {
      const text = `${r.title || ''}\n${r.description || r.body || ''}`;
      const vector = await embed(text).catch(() => null);
      if (vector) { await store.insert({ collection: col, refId: r.id, title: r.title, snippet: text.slice(0, 200), vector }); n++; }
    }
  }
  return n;
}

module.exports = { embed, search, reindex };
