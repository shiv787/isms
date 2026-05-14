#!/usr/bin/env bash
set -euo pipefail

# Imports a licensed ISO 27001:2022 (or ISO 27002 / ISO 9000 / ISO 9001) control
# set into the SoA framework store. Input must be JSON of the shape:
#
#   { "framework": "ISO 27001:2022",
#     "controls": [ { "ref": "A.5.1", "title": "...", "description": "..." }, ... ] }
#
# Usage: scripts/import-iso-controls.sh path/to/iso-27001-2022.json

if [ $# -lt 1 ]; then
  echo "usage: $0 <iso-controls.json>"
  exit 2
fi

FILE="$1"
[ -f "$FILE" ] || { echo "no such file: $FILE"; exit 1; }

DATA_DIR="${DATA_DIR:-./data}"
mkdir -p "$DATA_DIR/frameworks"
cp "$FILE" "$DATA_DIR/frameworks/$(basename "$FILE")"

echo "Imported $FILE into $DATA_DIR/frameworks/."
echo "Restart the server (or delete data/soa.json and restart) to re-seed."
