'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { dataPath, BACKEND } = require('../storage');

const cache = new Map();
const locks = new Map();

function fileFor(name) { return dataPath(`${name}.json`); }

function readSync(name) {
  if (cache.has(name)) return cache.get(name);
  const f = fileFor(name);
  if (!fs.existsSync(f)) { cache.set(name, []); return []; }
  try {
    const arr = JSON.parse(fs.readFileSync(f, 'utf8'));
    cache.set(name, arr);
    return arr;
  } catch (e) {
    console.warn(`[jsonStore] corrupt ${f}, starting empty`, e.message);
    cache.set(name, []);
    return [];
  }
}

async function writeAtomic(name, arr) {
  cache.set(name, arr);
  const f = fileFor(name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(arr, null, 2));
  await fs.promises.rename(tmp, f);
}

function withLock(name, fn) {
  const prev = locks.get(name) || Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(name, next.catch(() => {}));
  return next;
}

function newId() {
  return crypto.randomBytes(8).toString('hex');
}

function collection(name) {
  return {
    name,
    async list(filter) {
      let arr = readSync(name).slice();
      if (filter) arr = arr.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
      return arr;
    },
    async get(id) {
      return readSync(name).find((r) => r.id === id) || null;
    },
    async insert(record) {
      return withLock(name, async () => {
        const arr = readSync(name).slice();
        const r = { id: record.id || newId(), createdAt: new Date().toISOString(), ...record };
        if (!r.id) r.id = newId();
        arr.push(r);
        await writeAtomic(name, arr);
        return r;
      });
    },
    async update(id, patch) {
      return withLock(name, async () => {
        const arr = readSync(name).slice();
        const i = arr.findIndex((r) => r.id === id);
        if (i < 0) return null;
        arr[i] = { ...arr[i], ...patch, updatedAt: new Date().toISOString() };
        await writeAtomic(name, arr);
        return arr[i];
      });
    },
    async remove(id) {
      return withLock(name, async () => {
        const arr = readSync(name).slice();
        const i = arr.findIndex((r) => r.id === id);
        if (i < 0) return false;
        arr.splice(i, 1);
        await writeAtomic(name, arr);
        return true;
      });
    },
    async replaceAll(arr) {
      return withLock(name, () => writeAtomic(name, arr));
    },
    async count() { return readSync(name).length; }
  };
}

function clearCache() { cache.clear(); }

module.exports = { collection, newId, clearCache, BACKEND };
