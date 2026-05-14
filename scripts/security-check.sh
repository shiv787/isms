#!/usr/bin/env bash
set -euo pipefail
echo "[security-check] npm audit"
npm audit --audit-level=high || true
echo "[security-check] outdated"
npm outdated || true
echo "[security-check] grep for hard-coded secrets"
! grep -RIn --exclude-dir=node_modules --exclude-dir=data \
  -E "(BEGIN PRIVATE KEY|AKIA[0-9A-Z]{16}|password\\s*=\\s*['\"][^'\"]+['\"])" \
  . || { echo "Potential secret found"; exit 1; }
echo "[security-check] OK"
