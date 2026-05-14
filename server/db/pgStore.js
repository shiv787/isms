'use strict';

// Reserved for a future PostgreSQL backend. Kept here so the dispatcher can
// be extended without restructuring routes. Not wired up — STORAGE_BACKEND
// only accepts json|sqlite|mariadb today.

module.exports = {
  init() { throw new Error('PostgreSQL backend not implemented'); }
};
