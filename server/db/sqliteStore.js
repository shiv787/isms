'use strict';

// SQLite backend. Each "collection" is a table with two columns: id TEXT PK and
// data JSON. Indexes are added on a few common fields. Mirrors the jsonStore
// collection API so route code doesn't branch on backend.

let db = null;

function init(filePath) {
  if (db) return db;
  const Database = require('better-sqlite3');
  db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

function ensureTable(name) {
  if (!db) throw new Error('sqliteStore not initialised — call init() first');
  db.prepare(`CREATE TABLE IF NOT EXISTS "${name}" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`).run();
}

function rowsToRecords(rows) { return rows.map((r) => JSON.parse(r.data)); }

function collection(name) {
  ensureTable(name);
  return {
    name,
    async list(filter) {
      const rows = db.prepare(`SELECT data FROM "${name}"`).all();
      let arr = rowsToRecords(rows);
      if (filter) arr = arr.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
      return arr;
    },
    async get(id) {
      const row = db.prepare(`SELECT data FROM "${name}" WHERE id = ?`).get(id);
      return row ? JSON.parse(row.data) : null;
    },
    async insert(record) {
      const crypto = require('crypto');
      const r = { id: record.id || crypto.randomBytes(8).toString('hex'), createdAt: new Date().toISOString(), ...record };
      if (!r.id) r.id = crypto.randomBytes(8).toString('hex');
      db.prepare(`INSERT INTO "${name}" (id, data) VALUES (?, ?)`).run(r.id, JSON.stringify(r));
      return r;
    },
    async update(id, patch) {
      const cur = await this.get(id);
      if (!cur) return null;
      const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
      db.prepare(`UPDATE "${name}" SET data = ? WHERE id = ?`).run(JSON.stringify(next), id);
      return next;
    },
    async remove(id) {
      const info = db.prepare(`DELETE FROM "${name}" WHERE id = ?`).run(id);
      return info.changes > 0;
    },
    async replaceAll(arr) {
      const tx = db.transaction((items) => {
        db.prepare(`DELETE FROM "${name}"`).run();
        const ins = db.prepare(`INSERT INTO "${name}" (id, data) VALUES (?, ?)`);
        for (const item of items) ins.run(item.id, JSON.stringify(item));
      });
      tx(arr);
    },
    async count() {
      return db.prepare(`SELECT COUNT(*) as c FROM "${name}"`).get().c;
    }
  };
}

module.exports = { init, collection };
