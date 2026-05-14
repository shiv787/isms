#!/usr/bin/env bash
set -euo pipefail
# Emergency reset: clear TOTP for a user when they've lost their device.
# Requires direct access to the data directory.

if [ $# -lt 1 ]; then
  echo "usage: $0 <user-email>"
  exit 2
fi
EMAIL="$1"
DATA_DIR="${DATA_DIR:-./data}"
USERS="$DATA_DIR/users.json"
[ -f "$USERS" ] || { echo "no users.json at $USERS"; exit 1; }

node -e "
  const fs = require('fs');
  const f = '$USERS';
  const arr = JSON.parse(fs.readFileSync(f, 'utf8'));
  let n = 0;
  for (const u of arr) {
    if (u.email && u.email.toLowerCase() === '$EMAIL'.toLowerCase()) {
      u.totpSecret = null;
      u.totpSecretPending = null;
      n++;
    }
  }
  fs.writeFileSync(f, JSON.stringify(arr, null, 2));
  console.log(\`reset \${n} record(s)\`);
"
