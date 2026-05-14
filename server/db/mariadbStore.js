'use strict';

const { getPool } = require('./mariadbDatabase');
const crypto = require('crypto');

const ensured = new Set();

async function ensureTable(name) {
  if (ensured.has(name)) return;
  const pool = getPool();
  await pool.query(
    `CREATE TABLE IF NOT EXISTS \`${name}\` (id VARCHAR(64) PRIMARY KEY, data JSON NOT NULL)`
  );
  ensured.add(name);
}

function collection(name) {
  return {
    name,
    async list(filter) {
      await ensureTable(name);
      const [rows] = await getPool().query(`SELECT data FROM \`${name}\``);
      let arr = rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data));
      if (filter) arr = arr.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
      return arr;
    },
    async get(id) {
      await ensureTable(name);
      const [rows] = await getPool().query(`SELECT data FROM \`${name}\` WHERE id = ?`, [id]);
      if (rows.length === 0) return null;
      return typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
    },
    async insert(record) {
      await ensureTable(name);
      const r = { id: record.id || crypto.randomBytes(8).toString('hex'), createdAt: new Date().toISOString(), ...record };
      if (!r.id) r.id = crypto.randomBytes(8).toString('hex');
      await getPool().query(`INSERT INTO \`${name}\` (id, data) VALUES (?, ?)`, [r.id, JSON.stringify(r)]);
      return r;
    },
    async update(id, patch) {
      const cur = await this.get(id);
      if (!cur) return null;
      const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
      await getPool().query(`UPDATE \`${name}\` SET data = ? WHERE id = ?`, [JSON.stringify(next), id]);
      return next;
    },
    async remove(id) {
      await ensureTable(name);
      const [res] = await getPool().query(`DELETE FROM \`${name}\` WHERE id = ?`, [id]);
      return res.affectedRows > 0;
    },
    async replaceAll(arr) {
      await ensureTable(name);
      const pool = getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(`DELETE FROM \`${name}\``);
        for (const item of arr) {
          await conn.query(`INSERT INTO \`${name}\` (id, data) VALUES (?, ?)`, [item.id, JSON.stringify(item)]);
        }
        await conn.commit();
      } catch (e) { await conn.rollback(); throw e; }
      finally { conn.release(); }
    },
    async count() {
      await ensureTable(name);
      const [rows] = await getPool().query(`SELECT COUNT(*) as c FROM \`${name}\``);
      return rows[0].c;
    }
  };
}

module.exports = { collection };
