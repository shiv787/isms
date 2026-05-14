'use strict';

const db = require('../db/database');

const SEARCHABLE = [
  ['templates', ['title', 'body', 'tags']],
  ['risks', ['title', 'description', 'category']],
  ['guidance', ['title', 'body']],
  ['soa', ['title', 'description', 'ref']],
  ['findings', ['title', 'description']]
];

function score(text, terms) {
  const t = text.toLowerCase();
  let s = 0;
  for (const term of terms) {
    const idx = t.indexOf(term);
    if (idx >= 0) s += 10 - Math.min(9, Math.floor(idx / 50));
  }
  return s;
}

async function search(query, { limit = 20 } = {}) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = [];
  for (const [col, fields] of SEARCHABLE) {
    const rows = await db.collection(col).list();
    for (const r of rows) {
      const text = fields.map((f) => {
        const v = r[f];
        return Array.isArray(v) ? v.join(' ') : (v || '');
      }).join(' ');
      const s = score(text, terms);
      if (s > 0) {
        results.push({ collection: col, id: r.id, title: r.title || r.subject || r.ref, snippet: text.slice(0, 200), score: s });
      }
    }
  }
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

module.exports = { search };
