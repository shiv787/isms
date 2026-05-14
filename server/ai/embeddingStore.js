'use strict';

const db = require('../db/database');

const store = () => db.collection('embeddings');

module.exports = {
  list() { return store().list(); },
  insert(r) { return store().insert(r); },
  async clear() { await store().replaceAll([]); }
};
