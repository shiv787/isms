'use strict';
// Removes incomplete or orphan bundles produced by interrupted seed runs.
// Run with: node scripts/fix-demo-bundles.js

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
let n = 0;
for (const f of ['soa.json', 'templates.json']) {
  const fp = path.join(DATA_DIR, f);
  if (!fs.existsSync(fp)) continue;
  try {
    const arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const filtered = arr.filter((r) => r && r.id);
    if (filtered.length !== arr.length) {
      fs.writeFileSync(fp, JSON.stringify(filtered, null, 2));
      console.log(`fixed ${f}: removed ${arr.length - filtered.length} records`);
      n += arr.length - filtered.length;
    }
  } catch (e) {
    console.warn(`could not parse ${f}: ${e.message}`);
  }
}
console.log(`Total removed: ${n}`);
