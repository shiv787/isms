#!/usr/bin/env bash
set -euo pipefail
DATA_DIR="${DATA_DIR:-./data}"
TS="$(date +%Y%m%d-%H%M%S)"
TARGET="backup-$TS.tar.gz"
tar czf "$TARGET" "$DATA_DIR"
echo "Backup written to $TARGET"
echo "Now run: bash scripts/server_restart.sh (or your deploy command)"
