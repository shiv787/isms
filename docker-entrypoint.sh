#!/usr/bin/env bash
set -euo pipefail

: "${JWT_SECRET:?JWT_SECRET must be set (32+ chars)}"
mkdir -p "${DATA_DIR:-/data}"
exec "$@"
