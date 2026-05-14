'use strict';

// Naïve PDF-derived finding parser — splits on lines that start with "CVE-" or
// look like "[High] " / "[Medium] " markers. Real reports vary, so this is a
// best-effort scaffold.

function extract(text) {
  const out = [];
  const lines = String(text || '').split(/\r?\n/);
  let current = null;
  const sevRe = /^\s*\[(Low|Medium|High|Critical)\]\s*(.+)$/i;
  for (const line of lines) {
    const m = line.match(sevRe);
    if (m) {
      if (current) out.push(current);
      current = { title: m[2].trim(), description: '', severity: m[1] };
    } else if (current) {
      current.description += (current.description ? '\n' : '') + line;
    }
  }
  if (current) out.push(current);
  return out;
}

module.exports = { extract };
