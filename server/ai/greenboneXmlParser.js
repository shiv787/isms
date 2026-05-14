'use strict';

// Extract findings from a Greenbone / OpenVAS XML report. The structure
// varies by version; we look for common shapes and degrade gracefully.

function extract(parsed) {
  const out = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.result) {
      const arr = Array.isArray(node.result) ? node.result : [node.result];
      for (const r of arr) {
        out.push({
          title: r.name || (r.nvt && r.nvt.name) || 'Unnamed finding',
          description: r.description || (r.nvt && r.nvt.tags) || '',
          severity: r.threat || r.severity || 'unknown'
        });
      }
    }
    for (const k of Object.keys(node)) walk(node[k]);
  };
  walk(parsed);
  return out;
}

module.exports = { extract };
