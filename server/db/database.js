'use strict';

// Backend dispatcher — every named collection routes through here so callers
// don't need to know whether json, sqlite, or mariadb is configured. JSON is
// the source of truth for the public API of a "collection"; the other backends
// expose the same shape.

const { BACKEND } = require('./jsonStore');

function collection(name) {
  if (BACKEND === 'sqlite') return require('./sqliteStore').collection(name);
  if (BACKEND === 'mariadb') return require('./mariadbStore').collection(name);
  return require('./jsonStore').collection(name);
}

module.exports = { collection, backend: BACKEND };
