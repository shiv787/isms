'use strict';

const db = require('./database');

// Returns a tiny wrapper that exposes the underlying collection plus
// convenience methods used by routes / tests.
function make(collectionName) {
  return {
    collection: () => db.collection(collectionName),
    async list() { return db.collection(collectionName).list(); },
    async get(id) { return db.collection(collectionName).get(id); },
    async create(record) { return db.collection(collectionName).insert(record); },
    async update(id, patch) { return db.collection(collectionName).update(id, patch); },
    async remove(id) { return db.collection(collectionName).remove(id); }
  };
}

module.exports = make;
