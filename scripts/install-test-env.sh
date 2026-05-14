#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -v
npm install --no-audit --no-fund
npm test
